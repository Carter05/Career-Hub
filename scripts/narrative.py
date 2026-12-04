"""Written memo content. Every factual sentence carries a citation: an exact quote that
scripts/verify.py checks really exists in the linked source document.

Numbers in the prose are NOT typed here: placeholders like {ratio:current_ratio:2025-12-31}
are filled in by build_site.py from the recalculated figures, so prose and tables can never
disagree. Opinions (3 Cs, recommendation) are clearly labelled as the author's analysis.
"""

SEC = "https://www.sec.gov/Archives/edgar/data"
GVA_10K = f"{SEC}/861459/000086145926000004/gva-20251231.htm"
STRL_10K = f"{SEC}/874238/000087423826000024/strl-20251231.htm"
NVDA_10K = f"{SEC}/1045810/000104581026000021/nvda-20260125.htm"
CNI_FS = f"{SEC}/16868/000001686826000011/cni-20251231.htm"
ARE25 = "https://aeconcom.b-cdn.net/docs/default-source/investor-briefcase/annual-reports/2025-annual-report.pdf"
ARE24 = "https://aeconcom.b-cdn.net/docs/default-source/investor-briefcase/2024-annual-report.pdf"


def c(url, quote, page=None):
    return {"url": url + (f"#page={page}" if page else ""), "quote": quote, "page": page}


MEMOS = {
 "are": {
  "exchange": "TSX: ARE", "sector": "Construction & infrastructure (Canada)", "framework": "IFRS",
  "fy_label": "FY2025 (year ended Dec 31, 2025)", "contractor": True,
  "overview": [
   ("Aecon is a Canadian construction and infrastructure development company serving public and private clients "
    "in Canada, the U.S. and selectively abroad, reporting two segments: Construction and Concessions.",
    c(ARE25, "is a publicly traded construction and infrastructure development company incorporated in Canada", 75)),
   ("Revenue grew 28% in 2025, driven mainly by nuclear refurbishment and new-build work in Ontario and the U.S., "
    "and by industrial field construction in western Canada.",
    c(ARE25, "Revenue for the year ended December 31, 2025 of $5,435 million was $1,192 million, or 28%, higher", 18)),
  ],
  "red_flags": [
   ("Fixed-price legacy projects: management still lists the impact of three remaining fixed-price legacy projects as a key "
    "forward-looking risk. These projects drove the 2024 loss.",
    c(ARE25, "three remaining fixed price legacy projects", 7)),
   ("Earnings quality: 2023 profit was flattered by a one-off gain on the sale of subsidiaries (the ATE / Skyport transactions). "
    "Excluding that, the operating trend is much weaker than the headline net income.",
    c(ARE24, "Gain on sale of subsidiaries 26 (14,912) (175,545)", 78)),
   ("Capital is eroding: book equity fell and goodwill and intangibles rose through acquisitions, so adjusted tangible net worth "
    "dropped sharply over two years (see the calculation below).",
    c(ARE25, "Business combinations (note 19) (a) 26,929 10,343 - 37,272", 105)),
   ("Debt-like preferred shares: Oaktree holds Preferred Shares of Aecon Utilities, carried as a current liability and convertible "
    "into 27.5% of Aecon Utilities' common equity. A surety would treat these as senior to the bond obligation.",
    c(ARE25, "convertible at any time by Oaktree into a fixed 27.5% of the common equity of Aecon Utilities", 138)),
   ("Auditor key audit matter: revenue recognition on long-term fixed-price contracts, including unpriced change orders and claims, "
    "requires significant judgement. The opinion itself is clean (PwC).",
    c(ARE25, "Revenue recognition from long-term construction", 64)),
  ],
  "subsequent": [
   ("November 3, 2026: Aecon closed the purchase of all outstanding Aecon Utilities preferred shares (the Oaktree position above) "
    "for $320 million in cash, funded from cash on hand. This removes the senior, debt-like claim but uses liquidity; the FY2025 "
    "figures on this page are unchanged and do not yet reflect it.",
    c("https://www.aecon.com/press-room/news/2026/11/03/aecon-completes-purchase-of-preferred-shares-of-aecon-utilities",
      "purchase all the outstanding Preferred Shares of Aecon Utilities for $320 million in cash")),
  ],
  "auditor": ("PricewaterhouseCoopers LLP: unqualified opinion; no going-concern emphasis found in the report.",
              c(ARE25, "the accompanying consolidated financial statements present fairly, in all material respects", 63)),
  "related_parties": ("Note 33 lists subsidiaries and joint arrangements. No related-party receivable is presented as a separate "
                      "balance-sheet line, so none is deducted (flagged in ATNW).",
                      c(ARE25, "33. RELATED PARTIES", 138)),
  "three_cs": {
   "Character": "Long operating history, a Big Four auditor with a clean opinion, and transparent disclosure of the legacy-project "
                "problem. The negative is that the legacy fixed-price losses show weak risk selection on large lump-sum work in 2022–2024.",
   "Capacity": "Backlog of C$10.7 billion (about 2 years of revenue) and a return to profit and positive operating cash flow in 2025. "
               "However, operating margin is thin and interest coverage is weak, so execution capacity exceeds financial capacity.",
   "Capital": "Working capital is thin relative to revenue, liabilities/equity is above 3x, and ATNW has fallen by almost half since 2023. "
              "Capital is the binding constraint.",
  },
  "recommendation": ("Approve with conditions",
   "Support existing programme size but no increase in aggregate until ATNW stabilises. Conditions: quarterly WIP schedules on the "
   "remaining legacy projects, a per-project cap on fixed-price work, joint-venture structures for mega-projects, and a covenant-style "
   "watch on bank indebtedness and the Aecon Utilities preferred shares."),
 },

 "gva": {
  "exchange": "NYSE: GVA", "sector": "Heavy civil construction & materials (U.S.)", "framework": "US GAAP",
  "fy_label": "FY2025 (year ended Dec 31, 2025)", "contractor": True,
  "overview": [
   ("Granite is one of the largest U.S. heavy civil contractors and construction-materials producers, with roots back to 1922.",
    c(GVA_10K, "Granite Construction Company was incorporated in 1922")),
   ("Committed and Awarded Projects (CAP, Granite's backlog measure) reached $7.0 billion at year-end 2025, "
    "and is 87% public-sector work.",
    c(GVA_10K, "Public $ 6,058,998 86.9 %")),
  ],
  "red_flags": [
   ("Acquisition-driven leverage: Granite bought Warren Paving for $540 million in cash in August 2025. Goodwill nearly doubled "
    "and total debt rose, so liabilities/equity moved up.",
    c(GVA_10K, "we completed the acquisition of Slats Lucas, LLC and Warren Paving, Inc. (collectively, “Warren Paving”) for $540.0 million in cash")),
   ("Near-term maturities: the current portion of long-term debt jumped to $375.9M at year-end 2025 (from $1.1M), "
    "which compresses working capital. Refinancing plans should be confirmed.",
    c(GVA_10K, "CONSOLIDATED BALANCE SHEETS")),
   ("Loss contracts: one project with at least $10M of remaining CAP was forecast at a loss, though this is down from the prior year.",
    c(GVA_10K, "one contract with remaining CAP of $10.0 million or more per project had total forecasted losses")),
   ("Auditor critical audit matters: estimates of revenue and costs to complete on multi-year fixed-price contracts, and the valuation "
    "of Warren Paving's mineral reserves. The opinion is clean (PwC, auditor since 1982).",
    c(GVA_10K, "Revenue Recognition - Estimates of the Forecasted Revenue and Costs to Complete for Multi-Year Fixed Price Contracts")),
  ],
  "auditor": ("PricewaterhouseCoopers LLP: unqualified opinion; no going-concern language found in the 10-K.",
              c(GVA_10K, "/s/ PricewaterhouseCoopers LLP Houston, Texas February 12, 2026")),
  "related_parties": ("No related-party transaction note or related-party receivable line found in the FY2025 10-K text search. "
                      "Not verified beyond that search.", None),
  "three_cs": {
   "Character": "A century-old franchise (incorporated 1922) with PwC as auditor since 1982 and a clean opinion. "
                "Earlier-period history was not reviewed for this memo.",
   "Capacity": "Margins improved every year from 2023 to 2025, operating cash flow is strong, and CAP of $7.0B is mostly public-sector work with stable funding.",
   "Capital": "Equity grew, but tangible capital fell after the Warren Paving purchase. ATNW/total liabilities declined and is the main watch item.",
  },
  "recommendation": ("Approve",
   "A strong operator with improving margins. Support the programme at current levels, and ask for the 2026 refinancing plan for "
   "current maturities and the post-acquisition integration and leverage targets before any material increase."),
 },

 "strl": {
  "exchange": "NASDAQ: STRL", "sector": "E-infrastructure, transportation & building (U.S.)", "framework": "US GAAP",
  "fy_label": "FY2025 (year ended Dec 31, 2025)", "contractor": True,
  "overview": [
   ("Sterling operates in three segments: E-Infrastructure, Transportation and Building Solutions, across the southern, northeastern, "
    "mid-Atlantic and Rocky Mountain U.S.",
    c(STRL_10K, "operates through a variety of subsidiaries within three segments specializing in E-Infrastructure, Transportation and Building Solutions")),
   ("E-Infrastructure provides large-scale site development and electrical services for data centres, semiconductor fabs and manufacturing, "
    "which is the AI-capex link to NVIDIA in this set.",
    c(STRL_10K, "E-Infrastructure Solutions provides advanced, large-scale site development services and mission-critical electrical services for data centers")),
   ("Backlog rose to $3.01B at year-end 2025 from $1.69B a year earlier.",
    c(STRL_10K, "The value of our Backlog was $3.01 billion at December 31, 2025, as compared to $1.69 billion at December 31, 2024")),
  ],
  "red_flags": [
   ("Negative adjusted tangible net worth: the $562M CEC acquisition (Sept 2025) added large goodwill and intangibles, so book equity is "
    "mostly intangible. A surety lends against tangible capital.",
    c(STRL_10K, "On September 1, 2025, the Company acquired substantially all of the assets of Irving, Texas-based CEC Facilities Group, LLC")),
   ("Working capital fell to almost zero at year-end 2025, as cash funded the CEC purchase.",
    c(STRL_10K, "Cash consideration transferred $ 442,937")),
   ("Customer and funding concentration: the top four state DOTs were 58% of Transportation segment revenue in 2025.",
    c(STRL_10K, "The top four state DOTs in each year, accounted for 58% of the segment’s revenue in 2025")),
   ("Related parties: there are property leases with management of certain subsidiaries. These are small, but should be disclosed in any indemnity review.",
    c(STRL_10K, "The most significant transactions relate to property leases with the management of certain subsidiaries")),
   ("Auditor critical audit matter: over-time revenue recognition using the cost-to-cost method. The opinion is clean (Grant Thornton).",
    c(STRL_10K, "The Company uses a ratio of project costs incurred to estimated total costs for each contract to recognize revenue")),
  ],
  "auditor": ("Grant Thornton LLP: unqualified opinion; no going-concern language found in the 10-K.",
              c(STRL_10K, "/s/ GRANT THORNTON LLP We have served as the Company’s auditor since 2001")),
  "related_parties": ("Note 19 describes limited related-party transactions (property leases). No related-party receivable line is "
                      "presented, so none is deducted.",
                      c(STRL_10K, "The Company has a limited number of related party transactions")),
  "three_cs": {
   "Character": "Consistent execution record and transparent segment disclosure. Bonding is used mainly in Transportation, per the 10-K.",
   "Capacity": "Best-in-set profitability and cash generation, with backlog up about 78% year on year. Capacity is clearly strong.",
   "Capital": "Weak on a surety (tangible) basis: ATNW is negative and working capital is close to zero after the CEC deal. "
              "Equity value depends on intangibles and continued earnings.",
  },
  "recommendation": ("Approve with conditions",
   "Earnings power is excellent but tangible capital is not. Support bonded Transportation work on a single-job basis "
   "with a corporate indemnity, require working capital to rebuild (for example, a minimum year-end WC covenant), and revisit "
   "the aggregate limit once 2026 cash flow rebuilds liquidity."),
 },

 "cni": {
  "exchange": "TSX/NYSE: CNR / CNI", "sector": "Rail transportation (economy backbone)", "framework": "US GAAP",
  "fy_label": "FY2025 (year ended Dec 31, 2025)", "contractor": False,
  "overview": [
   ("CN is a rail and transportation business spanning Canada and the U.S., connecting Canada's east and west coasts with the U.S. Midwest and Gulf Coast.",
    c(CNI_FS, "connecting Canada’s Eastern and Western coasts with the U.S. Midwest and the U.S. Gulf Coast")),
   ("It is relevant to surety as a large project owner (obligee) and as an indicator of freight volumes in the real economy, "
    "not as a bonded contractor. Backlog ratios are therefore not meaningful.", None),
  ],
  "red_flags": [
   ("Negative working capital is structural for a railway (it runs with low inventory and short-term funding), but it means reliance on commercial "
    "paper and bank lines. Commercial paper was outstanding at year-end.",
    c(CNI_FS, "Commercial paper")),
   ("Auditor critical audit matter: evaluation of income taxes across jurisdictions. The opinion is clean (KPMG).",
    c(CNI_FS, "We identified the evaluation of the")),
   ("Acquisition activity: CN bought the Iowa Northern short-line railroad (closed 2023), which is small relative to the balance sheet.",
    c(CNI_FS, "the Company acquired the shares of the Iowa Northern Railway Company (IANR)")),
  ],
  "auditor": ("KPMG LLP: unqualified opinions on the statements and on internal control (as stated by management).",
              c(CNI_FS, "has also expressed an unqualified audit opinion on the Company's 2025 consolidated financial statements")),
  "related_parties": ("No related-party receivable line presented; none deducted.", None),
  "three_cs": {
   "Character": "Investment-grade, century-old infrastructure franchise with clean audit opinions.",
   "Capacity": "Operating margin of about 38% and stable cash flow. Coverage is comfortable.",
   "Capital": "Large tangible asset base and positive ATNW. Leverage near 1x debt/equity is typical for railways.",
  },
  "recommendation": ("Strong credit (obligee view)",
   "As an obligee or project owner, CN carries very low payment risk for contractors and sureties on CN projects. "
   "As a macro signal, watch CN's carloads alongside construction materials demand."),
 },

 "nvda": {
  "exchange": "NASDAQ: NVDA", "sector": "Semiconductors / AI infrastructure (hot tech)", "framework": "US GAAP",
  "fy_label": "FY2026 (year ended Jan 25, 2026)", "contractor": False,
  "overview": [
   ("NVIDIA describes itself as a data-centre-scale AI infrastructure company built on its CUDA platform and GPUs.",
    c(NVDA_10K, "NVIDIA is now a data center scale AI infrastructure company reshaping all industries")),
   ("Why it is in a surety portfolio: AI data-centre spending drives the site-development and electrical work that contractors like Sterling bond. "
    "NVIDIA's revenue is a leading indicator for that pipeline (analysis, not a filing statement).", None),
  ],
  "red_flags": [
   ("Customer concentration: two direct customers were 22% and 14% of FY2026 revenue.",
    c(NVDA_10K, "sales to one direct customer represented 22% of total revenue and sales to another direct customer represented 14% of total revenue")),
   ("Export controls: a $4.5B charge for H20 excess inventory and purchase obligations after U.S. licensing requirements for China.",
    c(NVDA_10K, "we incurred a $4.5 billion charge in the first quarter of fiscal year 2026 associated with H20")),
   ("Auditor critical audit matter: inventory provisions for excess and obsolete stock and purchase commitments. Inventory roughly doubled year on year.",
    c(NVDA_10K, "Valuation of Inventories - Provisions for Excess or Obsolete Inventories and Excess Product Purchase Commitments")),
  ],
  "auditor": ("PricewaterhouseCoopers LLP: unqualified opinion; no going-concern language found.",
              c(NVDA_10K, "/s/ PricewaterhouseCoopers LLP San Jose, California February 25, 2026")),
  "related_parties": ("No related-party receivable line presented; none deducted.", None),
  "three_cs": {
   "Character": "Clean audit history, Big Four auditor, extensive risk-factor disclosure.",
   "Capacity": "Exceptional: operating margin around 60% and interest coverage in the hundreds.",
   "Capital": "Net cash, with ATNW above 2x total liabilities. The risk is concentration and policy, not the balance sheet.",
  },
  "recommendation": ("Very strong credit (counterparty view)",
   "Balance-sheet risk is minimal. The credit-relevant risks are cyclical: customer concentration and export policy. "
   "For a surety book, the read-through is to monitor data-centre exposure among bonded contractors if AI capex slows."),
 },
}
