// Smart fuzzy & synonym search for Victory Sports Hub UG.
// Handles football club nicknames/abbreviations ("Man U" -> Manchester United),
// player monikers ("CR7" -> Ronaldo), gear synonyms ("cleats"/"boots" -> footwear),
// and typos via bounded Levenshtein distance.

const ALIAS_GROUPS: Array<[string[], string[]]> = [
	[["man u", "manu", "man utd", "mufc", "red devils", "old trafford"], ["manchester united", "united", "man utd", "manchester"]],
	[["man city", "mcfc", "citizens"], ["manchester city", "city", "haaland", "de bruyne"]],
	[["barca", "fcb", "blaugrana", "cule"], ["barcelona", "barca", "messi", "yamal"]],
	[["real", "rma", "los blancos", "madrid"], ["real madrid", "madrid", "bellingham", "vinicius", "mbappe"]],
	[["gunners", "afc", "gooners"], ["arsenal", "saka", "odegaard"]],
	[["lfc", "reds", "kop", "anfield"], ["liverpool", "salah"]],
	[["cfc", "blues", "stamford"], ["chelsea", "palmer"]],
	[["psg", "paris"], ["paris saint-germain", "psg", "paris"]],
	[["juve", "bainconeri"], ["juventus", "juve"]],
	[["bayern", "munich"], ["bayern munich", "bayern"]],
	[["spurs", "thfc"], ["tottenham", "spurs"]],
	[["cr7", "ronaldo"], ["ronaldo", "portugal", "7", "cr7"]],
	[["lm10", "messi", "goat"], ["messi", "argentina", "10", "barcelona"]],
	[["selecao", "brasil"], ["brazil", "vinicius", "neymar"]],
	[["cranes", "ug", "uganda"], ["uganda", "cranes", "kampala"]],
	[["boots", "cleats", "studs", "spikes", "kicks", "trainers", "sneakers", "shoes"], ["footwear", "cleat", "runner", "court", "trainer", "turf", "boot"]],
	[["kit", "kits", "top", "shirt", "tshirt", "tee", "home kit", "away kit"], ["jersey", "shirt", "kit", "polo", "team"]],
	[["retro", "vintage", "classic", "90s", "80s", "y2k", "throwback"], ["retro", "vintage", "90s", "80s", "00s", "y2k"]],
	[["ball", "football", "soccer ball", "match ball"], ["football", "match", "ball", "gear"]],
	[["guards", "shinguards", "shin", "pads"], ["shin guards", "shin", "armor", "gear"]],
	[["jacket", "coat", "tracktop", "hoodie", "windbreaker", "zip"], ["jacket", "bomber", "cardigan", "hoodie", "outerwear", "track"]],
];

function normalize(input: string): string {
	return input
		.toLowerCase()
		.replace(/[’'`]/g, "")
		.replace(/[^a-z0-9\s]/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function expandQueryTerms(rawQuery: string): string[] {
	const q = normalize(rawQuery);
	if (!q) return [];
	const terms = new Set<string>(q.split(" ").filter(Boolean));
	terms.add(q);

	for (const [triggers, expansions] of ALIAS_GROUPS) {
		const matched = triggers.some(
			(t) => q === t || q.includes(t) || t.startsWith(q) && q.length >= 3,
		);
		if (matched) {
			for (const ex of expansions) {
				terms.add(ex);
				for (const w of ex.split(" ")) {
					if (w.length >= 2) terms.add(w);
				}
			}
		}
	}

	return Array.from(terms);
}

function editDistance(a: string, b: string): number {
	if (a === b) return 0;
	if (!a.length) return b.length;
	if (!b.length) return a.length;
	if (Math.abs(a.length - b.length) > 2) return 3;

	const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
	const curr = new Array<number>(b.length + 1).fill(0);

	for (let i = 1; i <= a.length; i += 1) {
		curr[0] = i;
		let rowMin = i;
		for (let j = 1; j <= b.length; j += 1) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1;
			curr[j] = Math.min(
				(prev[j] ?? 0) + 1,
				(curr[j - 1] ?? 0) + 1,
				(prev[j - 1] ?? 0) + cost,
			);
			if (curr[j]! < rowMin) rowMin = curr[j]!;
		}
		if (rowMin > 2) return 3;
		for (let j = 0; j <= b.length; j += 1) prev[j] = curr[j]!;
	}
	return prev[b.length] ?? 3;
}

export function smartMatchScore(query: string, fields: Array<string | undefined | null>): number {
	const cleanQuery = normalize(query);
	if (!cleanQuery) return 1;

	const haystack = normalize(fields.filter(Boolean).join(" "));
	if (!haystack) return 0;

	if (haystack.includes(cleanQuery)) return 100;

	const expanded = expandQueryTerms(cleanQuery);
	const hayWords = haystack.split(" ").filter(Boolean);
	let score = 0;

	for (const term of expanded) {
		if (term.length < 2) continue;
		if (haystack.includes(term)) {
			score += term === cleanQuery ? 60 : 35;
			continue;
		}
		for (const hw of hayWords) {
			if (hw.startsWith(term) || term.startsWith(hw)) {
				score += 22;
				break;
			}
			if (term.length >= 4 && hw.length >= 4) {
				const maxDist = term.length >= 6 ? 2 : 1;
				const dist = editDistance(term, hw);
				if (dist <= maxDist) {
					score += 18 - dist * 5;
					break;
				}
			}
		}
	}

	return score;
}

export function smartFilterAndSort<T>(
	items: T[],
	query: string,
	extractFields: (item: T) => Array<string | undefined | null>,
): T[] {
	const q = query.trim();
	if (!q) return items;

	return items
		.map((item, idx) => ({
			item,
			idx,
			score: smartMatchScore(q, extractFields(item)),
		}))
		.filter((entry) => entry.score > 0)
		.sort((a, b) => b.score - a.score || a.idx - b.idx)
		.map((entry) => entry.item);
}
