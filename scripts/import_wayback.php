<?php
/**
 * Imports historical Philibert Flash Sales HTML snapshots (legacy PrestaShop layout)
 * into data/flash_sales.json and data/db.js.
 */

declare(strict_types=1);

$rootDir = dirname(__DIR__);
$dataDir = $rootDir . DIRECTORY_SEPARATOR . 'data';
$jsonPath = $dataDir . DIRECTORY_SEPARATOR . 'flash_sales.json';
$jsPath = $dataDir . DIRECTORY_SEPARATOR . 'db.js';
$scratchDir = 'C:/Users/kanaw/.gemini/antigravity/brain/e434e2d4-f6d5-4bce-98e8-06bf6f6b439b/scratch';

function parsePriceLegacy(string $text): ?float
{
    $clean = preg_replace('/[^\d,\.]/', '', $text);
    if ($clean === '' || $clean === null) {
        return null;
    }
    $clean = str_replace(',', '.', $clean);
    return round((float)$clean, 2);
}

function parseLegacyFile(string $filePath): array
{
    if (!file_exists($filePath)) {
        return [];
    }
    libxml_use_internal_errors(true);
    $doc = new DOMDocument();
    $doc->loadHTMLFile($filePath);
    libxml_clear_errors();
    $xp = new DOMXPath($doc);

    $cards = $xp->query('//li[contains(@class,"ajax_block_product")]');
    $items = [];

    foreach ($cards as $card) {
        $titleNode = $xp->query('.//p[contains(@class,"s_title_block")]//a', $card)->item(0);
        if (!$titleNode) {
            continue;
        }
        $name = trim(preg_replace('/\s+/', ' ', $titleNode->textContent));
        $url = trim($titleNode->getAttribute('href'));
        // Strip wayback prefix if present
        $url = preg_replace('#^https?://web\.archive\.org/web/\d+(?:id_)?/#', '', $url);

        if (!preg_match('#/(\d+)-[^/]+\.html#', $url, $m)) {
            continue;
        }
        $pid = $m[1];

        // Extract brand/publisher from URL slug (/en/<publisher>/123-...)
        $brand = '';
        if (preg_match('#philibertnet\.com/(?:en|fr)/([^/]+)/\d+-#', $url, $bm)) {
            $brand = ucwords(str_replace('-', ' ', $bm[1]));
        }

        // Image
        $imgNode = $xp->query('.//a[contains(@class,"product_img_link")]//img', $card)->item(0);
        $image = $imgNode ? trim($imgNode->getAttribute('src')) : '';
        $image = preg_replace('#^https?://web\.archive\.org/web/\d+(?:im_|id_)?/#', '', $image);

        // Prices
        $priceNode = $xp->query('.//p[contains(@class,"price_container")]//span[contains(@class,"price") and not(contains(@class,"old-price")) and not(contains(@class,"price-discount"))]', $card)->item(0);
        $oldPriceNode = $xp->query('.//span[contains(@class,"old-price")]', $card)->item(0);

        $price = $priceNode ? parsePriceLegacy($priceNode->textContent) : null;
        $oldPrice = $oldPriceNode ? parsePriceLegacy($oldPriceNode->textContent) : null;

        if ($price === null || $oldPrice === null || $oldPrice <= 0) {
            continue;
        }

        $discountEur = round(max(0, $oldPrice - $price), 2);
        $discountPct = (int)round((($oldPrice - $price) / $oldPrice) * 100);

        // Language
        $langNode = $xp->query('.//li[contains(@class,"langue")]', $card)->item(0);
        $language = $langNode ? trim(preg_replace('/\s+/', ' ', $langNode->textContent)) : '';

        // Stock (check if add_to_cart exists)
        $addCart = $xp->query('.//*[contains(@class,"ajax_add_to_cart_button")]', $card);
        $inStock = $addCart->length > 0;

        $items[$pid] = [
            'id' => $pid,
            'name' => $name,
            'brand' => $brand,
            'category' => 'Board games',
            'subcategories' => [],
            'language' => $language,
            'url' => $url,
            'image' => $image,
            'price' => $price,
            'originalPrice' => $oldPrice,
            'discountEur' => $discountEur,
            'discountPct' => $discountPct,
            'inStock' => $inStock,
        ];
    }

    return $items;
}

$snapshots = [
    [
        'weekId' => '2026-04-14',
        'scrapedAt' => '2026-04-17T11:51:38+02:00',
        'countdownEnd' => '2026-04-21 12:00:00',
        'files' => [
            "$scratchDir/wb_2026-04-17.html",
        ],
    ],
    [
        'weekId' => '2026-02-10',
        'scrapedAt' => '2026-02-13T11:57:16+01:00',
        'countdownEnd' => '2026-02-17 12:00:00',
        'files' => [
            "$scratchDir/wb_2026-02-13.html",
            "$scratchDir/wb_2026-02-13_p2.html",
            "$scratchDir/wb_2026-02-13_p3.html",
        ],
    ],
];

$db = json_decode(file_get_contents($jsonPath), true);
if (!is_array($db)) {
    throw new RuntimeException("Could not load $jsonPath");
}

foreach ($snapshots as $snap) {
    $weekId = $snap['weekId'];
    $allItems = [];
    foreach ($snap['files'] as $f) {
        foreach (parseLegacyFile($f) as $pid => $item) {
            $allItems[$pid] = $item;
        }
    }
    echo "Week $weekId: parsed " . count($allItems) . " unique games\n";
    if (count($allItems) === 0) {
        continue;
    }

    $discounts = array_column($allItems, 'discountPct');
    $weekEntry = [
        'weekId' => $weekId,
        'scrapedAt' => $snap['scrapedAt'],
        'countdownEnd' => $snap['countdownEnd'],
        'totalGames' => count($allItems),
        'avgDiscountPct' => round(array_sum($discounts) / count($discounts), 1),
        'maxDiscountPct' => max($discounts),
        'gameIds' => array_values(array_keys($allItems)),
    ];

    $foundWeek = false;
    foreach ($db['weeks'] as $idx => $w) {
        if (($w['weekId'] ?? '') === $weekId) {
            $db['weeks'][$idx] = $weekEntry;
            $foundWeek = true;
            break;
        }
    }
    if (!$foundWeek) {
        $db['weeks'][] = $weekEntry;
    }

    foreach ($allItems as $pid => $item) {
        if (!isset($db['games'][$pid])) {
            $db['games'][$pid] = [
                'id' => $pid,
                'name' => $item['name'],
                'brand' => $item['brand'],
                'category' => $item['category'],
                'subcategories' => [],
                'language' => $item['language'] !== '' ? $item['language'] : 'N/A',
                'url' => $item['url'],
                'image' => $item['image'],
                'firstSeenWeek' => $weekId,
                'lastSeenWeek' => $weekId,
                'bestDiscountPct' => $item['discountPct'],
                'lowestPrice' => $item['price'],
                'history' => [],
            ];
        } else {
            if (empty($db['games'][$pid]['language']) || $db['games'][$pid]['language'] === 'N/A') {
                if ($item['language'] !== '') {
                    $db['games'][$pid]['language'] = $item['language'];
                }
            }
            if (strcmp($weekId, $db['games'][$pid]['firstSeenWeek']) < 0) {
                $db['games'][$pid]['firstSeenWeek'] = $weekId;
            }
            if (strcmp($weekId, $db['games'][$pid]['lastSeenWeek']) > 0) {
                $db['games'][$pid]['lastSeenWeek'] = $weekId;
            }
        }

        $histRec = [
            'weekId' => $weekId,
            'price' => $item['price'],
            'originalPrice' => $item['originalPrice'],
            'discountEur' => $item['discountEur'],
            'discountPct' => $item['discountPct'],
            'inStock' => $item['inStock'],
            'scrapedAt' => $snap['scrapedAt'],
        ];

        $history = $db['games'][$pid]['history'] ?? [];
        $foundH = false;
        foreach ($history as $hIdx => $h) {
            if (($h['weekId'] ?? '') === $weekId) {
                $history[$hIdx] = $histRec;
                $foundH = true;
                break;
            }
        }
        if (!$foundH) {
            $history[] = $histRec;
        }
        usort($history, function ($a, $b) { return strcmp($a['weekId'], $b['weekId']); });
        $db['games'][$pid]['history'] = $history;

        $bestPct = 0;
        $lowestPrice = null;
        foreach ($history as $h) {
            if (($h['discountPct'] ?? 0) > $bestPct) {
                $bestPct = (int)$h['discountPct'];
            }
            if ($h['price'] !== null && ($lowestPrice === null || $h['price'] < $lowestPrice)) {
                $lowestPrice = (float)$h['price'];
            }
        }
        $db['games'][$pid]['bestDiscountPct'] = $bestPct;
        $db['games'][$pid]['lowestPrice'] = $lowestPrice;
    }
}

usort($db['weeks'], function ($a, $b) { return strcmp($b['weekId'], $a['weekId']); });
$db['currentWeekId'] = $db['weeks'][0]['weekId'];

$jsonOut = json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
file_put_contents($jsonPath, $jsonOut);
file_put_contents($jsPath, "window.PHILIBERT_DB = " . $jsonOut . ";\n");
echo "Done! Total weeks: " . count($db['weeks']) . " | Total games: " . count($db['games']) . "\n";
