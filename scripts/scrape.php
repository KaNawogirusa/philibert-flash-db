<?php
/**
 * Philibert Flash Sales Scraper
 * Fetches all pages of https://www.philibertnet.com/en/flash-sales
 * and updates data/flash_sales.json + data/db.js.
 */

declare(strict_types=1);

$baseUrl = 'https://www.philibertnet.com';
$flashUrl = $baseUrl . '/en/flash-sales';
$rootDir = dirname(__DIR__);
$dataDir = $rootDir . DIRECTORY_SEPARATOR . 'data';
$jsonPath = $dataDir . DIRECTORY_SEPARATOR . 'flash_sales.json';
$jsPath = $dataDir . DIRECTORY_SEPARATOR . 'db.js';

if (!is_dir($dataDir)) {
    mkdir($dataDir, 0777, true);
}

function fetchUrl(string $url): string
{
    $opts = [
        'http' => [
            'method' => 'GET',
            'header' => implode("\r\n", [
                'User-Agent: Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
                'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                'Accept-Language: en-US,en;q=0.9',
            ]),
            'timeout' => 25,
        ],
        'ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
        ],
    ];
    $context = stream_context_create($opts);
    $html = @file_get_contents($url, false, $context);
    if ($html === false) {
        throw new RuntimeException("Failed to fetch URL: $url");
    }
    return $html;
}

function parsePrice(string $text): ?float
{
    // Handles formats like "32,35€" or "32.35 €"
    $clean = preg_replace('/[^\d,\.]/', '', $text);
    if ($clean === '' || $clean === null) {
        return null;
    }
    $clean = str_replace(',', '.', $clean);
    return round((float)$clean, 2);
}

function parsePage(string $html, string $baseUrl): array
{
    libxml_use_internal_errors(true);
    $doc = new DOMDocument();
    $doc->loadHTML('<?xml encoding="utf-8" ?>' . $html);
    libxml_clear_errors();
    $xpath = new DOMXPath($doc);

    // Detect max page number from pagination
    $maxPage = 1;
    $pageLinks = $xpath->query('//a[contains(@href,"flash-sales?p=")]');
    foreach ($pageLinks as $link) {
        $href = $link->getAttribute('href');
        if (preg_match('/[?&]p=(\d+)/', $href, $m)) {
            $p = (int)$m[1];
            if ($p > $maxPage) {
                $maxPage = $p;
            }
        }
    }

    $cards = $xpath->query('//div[contains(@class,"product-card") and @data-pid]');
    $items = [];

    foreach ($cards as $card) {
        $pid = trim($card->getAttribute('data-pid'));
        if ($pid === '') {
            continue;
        }

        $datalayerRaw = $card->getAttribute('data-datalayer-event');
        $dl = $datalayerRaw ? json_decode($datalayerRaw, true) : null;

        // Title & URL
        $titleNode = $xpath->query('.//a[contains(@class,"product-card__title")]', $card)->item(0);
        $name = $dl['item_name'] ?? ($titleNode ? trim(preg_replace('/\s+/', ' ', $titleNode->textContent)) : "Game #$pid");
        $href = $titleNode ? trim($titleNode->getAttribute('href')) : '';
        $url = $href !== '' ? (strpos($href, 'http') === 0 ? $href : $baseUrl . $href) : $baseUrl . "/en/product-$pid.html";

        // Image
        $imgNode = $xpath->query('.//img[contains(@class,"product-card__thumb")][1]', $card)->item(0);
        $image = $imgNode ? trim($imgNode->getAttribute('src')) : '';

        // Prices
        $priceNode = $xpath->query('.//*[contains(@class,"product-card__price") and not(contains(@class,"--old")) and not(contains(@class,"container")) and not(contains(@class,"prices"))]', $card)->item(0);
        $oldPriceNode = $xpath->query('.//*[contains(@class,"product-card__price--old")]', $card)->item(0);

        $price = isset($dl['price']) ? round((float)$dl['price'], 2) : ($priceNode ? parsePrice($priceNode->textContent) : null);
        $oldPrice = $oldPriceNode ? parsePrice($oldPriceNode->textContent) : null;
        $discountEur = isset($dl['discount']) ? round((float)$dl['discount'], 2) : null;

        if ($oldPrice === null && $price !== null && $discountEur !== null && $discountEur > 0) {
            $oldPrice = round($price + $discountEur, 2);
        }
        if ($discountEur === null && $oldPrice !== null && $price !== null) {
            $discountEur = round(max(0, $oldPrice - $price), 2);
        }

        $discountPct = 0;
        if ($oldPrice !== null && $oldPrice > 0 && $price !== null) {
            $discountPct = (int)round((($oldPrice - $price) / $oldPrice) * 100);
        }

        // Countdown
        $cdNode = $xpath->query('.//*[@data-countdown]', $card)->item(0);
        $countdownEnd = $cdNode ? trim($cdNode->getAttribute('data-countdown')) : null;

        // Out of stock check (if product-card has oos class or add-to-cart is missing)
        $cardClass = $card->getAttribute('class');
        $inStock = strpos($cardClass, 'product-card--oos') === false;

        // Categories & brand from datalayer
        $brand = $dl['item_brand'] ?? '';
        $category = $dl['item_category'] ?? 'Board games';
        $subcategories = [];
        for ($i = 2; $i <= 5; $i++) {
            $key = "item_category$i";
            if (!empty($dl[$key]) && !in_array($dl[$key], ['By Publishers', 'All our products'], true)) {
                $subcategories[] = $dl[$key];
            }
        }

        $items[$pid] = [
            'id' => $pid,
            'name' => $name,
            'brand' => $brand,
            'category' => $category,
            'subcategories' => array_values(array_unique($subcategories)),
            'url' => $url,
            'image' => $image,
            'price' => $price,
            'originalPrice' => $oldPrice,
            'discountEur' => $discountEur,
            'discountPct' => $discountPct,
            'countdownEnd' => $countdownEnd,
            'inStock' => $inStock,
        ];
    }

    return [
        'maxPage' => $maxPage,
        'items' => $items,
    ];
}

function determineWeekId(?string $countdownEnd): string
{
    $tz = new DateTimeZone('Europe/Paris');
    if ($countdownEnd) {
        try {
            $endDt = new DateTimeImmutable(trim($countdownEnd), $tz);
            // Flash sales run Tuesday 12:00 -> next Tuesday 12:00
            $startDt = $endDt->modify('-7 days');
            return $startDt->format('Y-m-d');
        } catch (Throwable $e) {
            // fallback below
        }
    }
    $now = new DateTimeImmutable('now', $tz);
    // Most recent Tuesday (or today if Tuesday)
    $dayOfWeek = (int)$now->format('N'); // 1=Mon, 2=Tue, ...
    $daysSinceTuesday = ($dayOfWeek >= 2) ? ($dayOfWeek - 2) : ($dayOfWeek + 5);
    return $now->modify("-{$daysSinceTuesday} days")->format('Y-m-d');
}

echo "Fetching page 1: $flashUrl\n";
$firstHtml = fetchUrl($flashUrl);
$firstParsed = parsePage($firstHtml, $baseUrl);
$maxPage = $firstParsed['maxPage'];
$allItems = $firstParsed['items'];
echo "Page 1: " . count($firstParsed['items']) . " items (detected $maxPage pages)\n";

for ($p = 2; $p <= $maxPage; $p++) {
    usleep(350000); // 350ms polite delay
    $pageUrl = $flashUrl . '?p=' . $p;
    echo "Fetching page $p: $pageUrl\n";
    $html = fetchUrl($pageUrl);
    $parsed = parsePage($html, $baseUrl);
    echo "Page $p: " . count($parsed['items']) . " items\n";
    foreach ($parsed['items'] as $pid => $item) {
        $allItems[$pid] = $item;
    }
}

echo "Total unique games scraped: " . count($allItems) . "\n";
if (count($allItems) === 0) {
    fwrite(STDERR, "No items found! Aborting save to avoid overwriting data.\n");
    exit(1);
}

// Determine weekId and countdownEnd
$countdownEnd = null;
foreach ($allItems as $item) {
    if (!empty($item['countdownEnd'])) {
        $countdownEnd = $item['countdownEnd'];
        break;
    }
}
$weekId = determineWeekId($countdownEnd);
$nowIso = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format(DateTimeInterface::ATOM);

// Load existing DB
$db = [
    'lastUpdated' => $nowIso,
    'currentWeekId' => $weekId,
    'weeks' => [],
    'games' => [],
];

if (file_exists($jsonPath)) {
    $existing = json_decode(file_get_contents($jsonPath), true);
    if (is_array($existing)) {
        $db['weeks'] = $existing['weeks'] ?? [];
        $db['games'] = $existing['games'] ?? [];
    }
}

// Compute week stats
$discounts = array_column($allItems, 'discountPct');
$avgDiscount = count($discounts) > 0 ? round(array_sum($discounts) / count($discounts), 1) : 0;
$maxDiscount = count($discounts) > 0 ? max($discounts) : 0;

// Upsert week metadata
$weekEntry = [
    'weekId' => $weekId,
    'scrapedAt' => $nowIso,
    'countdownEnd' => $countdownEnd,
    'totalGames' => count($allItems),
    'avgDiscountPct' => $avgDiscount,
    'maxDiscountPct' => $maxDiscount,
    'gameIds' => array_values(array_keys($allItems)),
];

$weekIndex = null;
foreach ($db['weeks'] as $idx => $w) {
    if (($w['weekId'] ?? '') === $weekId) {
        $weekIndex = $idx;
        break;
    }
}
if ($weekIndex !== null) {
    $db['weeks'][$weekIndex] = $weekEntry;
} else {
    $db['weeks'][] = $weekEntry;
}

// Sort weeks descending (newest first)
usort($db['weeks'], function ($a, $b) { return strcmp($b['weekId'], $a['weekId']); });

// Upsert games & their weekly history
foreach ($allItems as $pid => $item) {
    if (!isset($db['games'][$pid])) {
        $db['games'][$pid] = [
            'id' => $pid,
            'name' => $item['name'],
            'brand' => $item['brand'],
            'category' => $item['category'],
            'subcategories' => $item['subcategories'],
            'url' => $item['url'],
            'image' => $item['image'],
            'firstSeenWeek' => $weekId,
            'lastSeenWeek' => $weekId,
            'bestDiscountPct' => $item['discountPct'],
            'lowestPrice' => $item['price'],
            'history' => [],
        ];
    } else {
        // Update latest metadata
        $db['games'][$pid]['name'] = $item['name'];
        if ($item['brand'] !== '') {
            $db['games'][$pid]['brand'] = $item['brand'];
        }
        $db['games'][$pid]['url'] = $item['url'];
        if ($item['image'] !== '') {
            $db['games'][$pid]['image'] = $item['image'];
        }
        if (strcmp($weekId, $db['games'][$pid]['lastSeenWeek']) >= 0) {
            $db['games'][$pid]['lastSeenWeek'] = $weekId;
        }
        if (strcmp($weekId, $db['games'][$pid]['firstSeenWeek']) < 0) {
            $db['games'][$pid]['firstSeenWeek'] = $weekId;
        }
    }

    $historyRecord = [
        'weekId' => $weekId,
        'price' => $item['price'],
        'originalPrice' => $item['originalPrice'],
        'discountEur' => $item['discountEur'],
        'discountPct' => $item['discountPct'],
        'inStock' => $item['inStock'],
        'scrapedAt' => $nowIso,
    ];

    $history = $db['games'][$pid]['history'] ?? [];
    $foundHist = false;
    foreach ($history as $hIdx => $h) {
        if (($h['weekId'] ?? '') === $weekId) {
            $history[$hIdx] = $historyRecord;
            $foundHist = true;
            break;
        }
    }
    if (!$foundHist) {
        $history[] = $historyRecord;
    }

    // Sort history ascending by weekId
    usort($history, function ($a, $b) { return strcmp($a['weekId'], $b['weekId']); });
    $db['games'][$pid]['history'] = $history;

    // Recompute aggregates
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

// Fetch missing languages in batches using curl_multi
function extractLanguageFromHtml(string $html): string
{
    if ($html === '') {
        return '';
    }
    libxml_use_internal_errors(true);
    $doc = new DOMDocument();
    $doc->loadHTML('<?xml encoding="utf-8" ?>' . $html);
    libxml_clear_errors();
    $xpath = new DOMXPath($doc);
    $items = $xpath->query('//ul[contains(@class,"product-top-features")]//li[contains(@class,"product-top-features__item")]');
    foreach ($items as $li) {
        $text = trim(preg_replace('/\s+/', ' ', $li->textContent));
        if ($text === '') {
            continue;
        }
        // Skip age, duration, player count items
        if (preg_match('/(years? old|player|mn\b|\dh\b|from \d)/i', $text)) {
            continue;
        }
        return $text;
    }
    return '';
}

function fetchLanguagesBatch(array $urlsByPid, int $concurrency = 10): array
{
    $results = [];
    if (empty($urlsByPid) || !function_exists('curl_multi_init')) {
        return $results;
    }
    $chunks = array_chunk($urlsByPid, $concurrency, true);
    foreach ($chunks as $chunk) {
        $mh = curl_multi_init();
        $handles = [];
        foreach ($chunk as $pid => $url) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_TIMEOUT => 20,
                CURLOPT_USERAGENT => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
                CURLOPT_SSL_VERIFYPEER => true,
            ]);
            curl_multi_add_handle($mh, $ch);
            $handles[$pid] = $ch;
        }
        $running = null;
        do {
            $status = curl_multi_exec($mh, $running);
            if ($running) {
                curl_multi_select($mh, 0.5);
            }
        } while ($running > 0 && $status === CURLM_OK);

        foreach ($handles as $pid => $ch) {
            $html = curl_multi_getcontent($ch);
            $lang = is_string($html) ? extractLanguageFromHtml($html) : '';
            $results[$pid] = $lang !== '' ? $lang : 'N/A';
            curl_multi_remove_handle($mh, $ch);
            curl_close($ch);
        }
        curl_multi_close($mh);
        usleep(150000);
    }
    return $results;
}

$needLang = [];
foreach ($allItems as $pid => $item) {
    $existingLang = $db['games'][$pid]['language'] ?? '';
    if ($existingLang === '' || $existingLang === 'N/A') {
        $needLang[$pid] = $item['url'];
    }
}
if (!empty($needLang)) {
    echo "Fetching language for " . count($needLang) . " games...\n";
    $langs = fetchLanguagesBatch($needLang, 10);
    foreach ($langs as $pid => $lang) {
        $db['games'][$pid]['language'] = $lang;
    }
}

$db['lastUpdated'] = $nowIso;
$db['currentWeekId'] = $db['weeks'][0]['weekId'] ?? $weekId;

$jsonOut = json_encode($db, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
file_put_contents($jsonPath, $jsonOut);
file_put_contents($jsPath, "window.PHILIBERT_DB = " . $jsonOut . ";\n");

echo "Saved week $weekId (" . count($allItems) . " games) to $jsonPath and $jsPath\n";
