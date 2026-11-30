# Phase 8 research (T220, T221, T222)

Collected 30 Nov 2026 by Claude with a web search. **Most sources are secondary** (consultancies, carriers, vendor blogs). Before quoting
anything to the company, read the official text: the Ministry of Finance decisions (mof.gov.ae), MoIAT and Dubai Municipality guidelines,
and the current IATA DGR, IMDG Code and ADR. Nothing below is legal advice.

## T220 UAE e-invoicing dates (to verify on mof.gov.ae)
What the sources agree on:
- Legal basis: Ministerial Decisions 243 and 244 of 2025 (issued September 2025); amendments reported in 2026 (Ministerial Decision No. 66 of 2026).
- Pilot / voluntary phase from 1 July 2026.
- Businesses with revenue of AED 50 million or more: e-invoicing mandatory from **1 January 2027**; accredited service provider (ASP) to be
  appointed by **30 October 2026** (moved from 31 July 2026).
- Other businesses: ASP by 31 March 2027; mandatory from **1 July 2027**.
- Government entities: mandatory from **1 October 2027**.

Relevance to the demo: the WMS does not issue invoices; F79 stays Planned ("the ERP issues the e-invoice, the WMS stores its reference").

Sources: [Tally](https://tallysolutions.com/mena/uae-vat/uae-e-invoicing-timeline-2026-2027-complete-phase-by-phase-implementation-guide/),
[ClearTax](https://www.cleartax.com/ae/e-invoicing-uae), [taxadvisors.ae](https://taxadvisors.ae/e-invoicing/),
[KPMG](https://kpmg.com/us/en/taxnewsflash/news/2025/10/uae-framework-scope-implementation-e-invoicing-system.html),
[corporatefinanceuae.com](https://www.corporatefinanceuae.com/regulations/e-invoicing-uae/timeline).

## T221 Rules for perfume (to verify in the official texts)
**Product conformity and registration.** Perfumes and cosmetics placed on the UAE market must conform to ECAS (MoIAT, formerly ESMA);
perfume rules trace to Cabinet Resolution No. 5 of 2014. Registration at emirate level, usually Dubai Municipality. Dubai Municipality's
*Technical Guidelines for Fragrance Products* (V1, 2022) has a section 6.5 "Product Recall", and the cosmetics guidelines (V2.1, 2026) a
section 11.3 "Product Recall & Withdrawal": the recall obligations themselves were not read; read those sections before stating them.
For the demo: the recall flow (T130) traces and holds stock and keeps the record; what must be reported to the authority, and when, is open.
Note: the v1 quarantine screen's checklist cites the Saudi SFDA; the UAE references are ECAS / MoIAT and Dubai Municipality.

Sources: [Dubai Municipality fragrance guidelines V1](https://www.dm.gov.ae/wp-content/uploads/2022/07/DM-HSD-GU117-FP2_Technical-Guidelines-for-Fragrance-Products_V1.pdf),
[Dubai Municipality cosmetics guidelines V2.1](https://www.dm.gov.ae/wp-content/uploads/2026/01/DM-HSD-GU116-CPCP2_Technical-Guidelines-for-Cosmetic-Personal-Care-Products_V2.1.pdf),
[Intertek ECAS perfumes](https://www.intertek.com/government/product-conformity/ecas-perfumes-cosmetics/),
[Gowling WLG](https://gowlingwlg.com/en-ca/insights-resources/articles/2018/distributing-cosmetics-perfumery-products-in-uae) (2018).

**Dangerous goods.** Alcohol-based perfume is generally UN1266 "Perfumery products", Class 3, often packing group II; consumer sizes can
often go as limited quantity with the limited-quantity mark. The sources disagree on the per-bottle and per-box limits (they quote
different regulations), so take the limits from the current IATA DGR (67th edition, 2026) for air, the IMDG Code for sea and ADR for road.
For the demo: the system never classifies; the UN number, class and packing group come from the SDS entered by a person (T173), and the
shipping documents flag anything missing (T189).

Sources: [Asendia](https://www.asendia.co.uk/asendia-insights/how-to-safely-package-and-label-products-under-un-1266-regulations),
[TNT (UAE)](https://www.tnt.com/express/en_ae/site/how-to/ship-perfumes.html),
[Hong Kong FSD, UN 1266](https://es.hkfsd.gov.hk/dg/en/dangerous_goods/detail/231/),
[Shipping Solutions](https://shippingsolutions.com/blog/a-dangerous-good-shipped-by-any-other-name-would-smell-as-sweet).

**ERPs used by UAE manufacturers.** Not researched: no reliable source was found in this pass; ask the company which ERP they run.

## T222 Reference implementations (PROJECT_STATE section 13), checked 30 Nov 2026
Each link opened (HTTP 200) except the jmix.io article, which answers with a redirect that does not resolve: check it by hand.
Content was not re-read; only that the pages still exist.
