function hasAllowedFormat(imageUrl) {
    return /\.(jpg|jpeg|png|webp)(\?|$)/i.test(imageUrl);
}
function passesQuality(candidate) {
    const minWidth = 400;
    const minHeight = 400;
    const ratio = candidate.width / candidate.height;
    return (candidate.width >= minWidth &&
        candidate.height >= minHeight &&
        ratio >= 0.6 &&
        ratio <= 1.8 &&
        hasAllowedFormat(candidate.imageUrl));
}
function scoreCandidate(candidate) {
    const areaScore = candidate.width * candidate.height;
    const ratio = candidate.width / candidate.height;
    const ratioPenalty = Math.abs(1 - ratio) * 100000;
    const sourceBoost = candidate.source === "wikipedia" ? 25000 : candidate.source === "openverse" ? 20000 : 0;
    return areaScore - ratioPenalty + sourceBoost;
}
async function fetchWikipediaCandidates(productName, fetchFn) {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(productName)}&gsrlimit=5&prop=pageimages|info&piprop=original&pithumbsize=900&inprop=url&format=json&origin=*`;
    const response = await fetchFn(searchUrl);
    if (!response.ok) {
        return [];
    }
    const json = (await response.json());
    const pages = Object.values(json.query?.pages ?? {});
    return pages
        .map((page) => {
        const image = page.original ?? page.thumbnail;
        const imageUrl = image?.source;
        const width = image?.width ?? 0;
        const height = image?.height ?? 0;
        if (!imageUrl || !page.fullurl) {
            return null;
        }
        return {
            imageUrl,
            sourceUrl: page.fullurl,
            width,
            height,
            format: imageUrl.split(".").pop()?.toLowerCase() ?? "unknown",
            source: "wikipedia"
        };
    })
        .filter((candidate) => Boolean(candidate));
}
async function fetchOpenverseCandidates(productName, fetchFn) {
    const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(productName)}&page_size=10`;
    const response = await fetchFn(url, {
        headers: {
            "User-Agent": "indmedex-catalog-pipeline/1.0"
        }
    });
    if (!response.ok) {
        return [];
    }
    const json = (await response.json());
    return (json.results ?? [])
        .map((result) => {
        if (!result.url || !result.foreign_landing_url) {
            return null;
        }
        return {
            imageUrl: result.url,
            sourceUrl: result.foreign_landing_url,
            width: result.width ?? 0,
            height: result.height ?? 0,
            format: result.url.split(".").pop()?.toLowerCase() ?? "unknown",
            source: "openverse"
        };
    })
        .filter((candidate) => Boolean(candidate));
}
export async function enrichImages(products, retryQueue, fetchFn = fetch) {
    let enriched = 0;
    let missing = 0;
    for (const product of products) {
        if (product.primary_image_url) {
            continue;
        }
        const [wikiCandidates, openverseCandidates] = await Promise.all([
            fetchWikipediaCandidates(product.source_name, fetchFn),
            fetchOpenverseCandidates(product.source_name, fetchFn)
        ]);
        const bestCandidate = [...wikiCandidates, ...openverseCandidates]
            .filter(passesQuality)
            .sort((a, b) => scoreCandidate(b) - scoreCandidate(a))[0];
        if (!bestCandidate) {
            retryQueue.push({
                productId: product.id,
                reason: "no_image_found",
                details: `No valid image candidate found for '${product.source_name}'.`
            });
            missing += 1;
            continue;
        }
        product.primary_image_url = bestCandidate.imageUrl;
        product.image_source_url = bestCandidate.sourceUrl;
        enriched += 1;
    }
    return { enriched, missing };
}
export const imageScoring = {
    passesQuality,
    scoreCandidate
};
