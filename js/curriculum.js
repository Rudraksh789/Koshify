(() => {
  'use strict';

  const K12_CURRICULUM = [
    {
      grade: 1, age: '6–7 yrs', stage: 'Primary Stage', unitCount: '6 Units',
      title: 'Money Around Us & Tangible Value',
      focus: 'Physical Currency, Basic Needs vs. Wants, Labor, and Piggy Banks',
      bridge: 'Class 1 establishes tangible sensory anchors (handling physical cash, delaying gratification, and recognizing needs vs. wants). Class 2 builds on this by translating physical coins into mental math operations up to 200 and introducing tracking ledgers.',
      units: [
        { num: 1, name: 'The World of Money & Physical Currency', desc: 'Sensory recognition of metal coins and paper banknotes; identifying foundational denominations (1, 2, 5, 10, 20, 50) and currency hygiene.' },
        { num: 2, name: 'Needs vs. Wants & Making Choices', desc: 'Differentiating biological survival essentials (food, clean water, shelter) from discretionary desires (toys, treats) and prioritizing coins.' },
        { num: 3, name: 'Where Money Comes From (Earning & Work)', desc: 'Connecting money to daily labor; understanding that adults perform helpful work to earn income; tangible goods vs. helpful services.' },
        { num: 4, name: 'The Art of Saving & The Piggy Bank', desc: 'Safe physical storage in a piggy bank and practicing patience through delayed gratification to reach a target goal.' },
        { num: 5, name: 'Spending Smart & Market Exploration', desc: 'Reading price tags on shelves, sticking strictly to a shopping checklist, calculating change returned, and comparing two store items.' },
        { num: 6, name: 'Sharing, Caring & Invisible Money', desc: 'The spirit of charity and introductory awareness of digital bank transfers—understanding they represent real, hard-earned bank money.' },
      ],
    },
    {
      grade: 2, age: '7–8 yrs', stage: 'Primary Stage', unitCount: '6 Units',
      title: 'Making Choices, Skills & Early Banking',
      focus: 'Money Math up to 200, Scarcity, Trade-offs, Professional Skills, and Ledgers',
      bridge: 'Class 2 introduces decision trade-offs, skill-based earnings, and early ledger tracking. Class 3 scales these up into structured economic systems: expanding cash operations to 500 notes and modeling micro-venture costs.',
      units: [
        { num: 1, name: 'Denominations, Combinations & Money Math', desc: 'Assembling currency values up to 100 and 200 using mixed coin and banknote combinations; skip counting by 5s, 10s, and 20s.' },
        { num: 2, name: 'Choices, Trade-offs & Opportunity Cost', desc: 'Economic scarcity and opportunity cost in plain language: evaluating the value of the next-best choice left behind.' },
        { num: 3, name: 'Ways We Earn & The Value of Skills', desc: 'How deliberate practice and education transform into specialized professional skills; salaries, hourly wages, and self-employment.' },
        { num: 4, name: 'Advanced Saving, Goal Timelines & Early Banking', desc: 'Short-term vs. medium-term savings targets; keeping a simple (+/-) ledger; bank vaults, tellers, passbooks, and interest rewards.' },
        { num: 5, name: 'Smart Shopping, Unit Costs & Advertising Tricks', desc: 'Deconstructing commercials and catchy jingles; checking expiry dates, comparing store brands, and auditing receipts.' },
        { num: 6, name: 'Financial Responsibility, Community & Digital Safety', desc: 'Understanding family utility bills (electricity, water), civic amenities, and keeping passcodes and verification codes private.' },
      ],
    },
    {
      grade: 3, age: '8–9 yrs', stage: 'Upper Primary', unitCount: '8 Units',
      title: 'Markets, Business Basics & The Banking Cycle',
      focus: 'Notes up to 500, Market Supply & Demand, Savings Envelopes, and Micro-Venture Costs',
      bridge: 'Class 3 introduces market-wide trade, business startup math, and the basic lending cycle. Class 4 formalizes these into competitive market structures, compound growth, and risk pooling.',
      units: [
        { num: 1, name: 'Expanding Currency & Mental Math Fluency', desc: 'Handling denominations up to 500; mental multi-item grocery addition, subtraction for change due, and rounding to the nearest 10.' },
        { num: 2, name: 'The Economic Wheel: Supply, Demand & Scarcity', desc: 'How scarcity and surge demand push prices upward; how surplus stock leads to discounts; resource conservation.' },
        { num: 3, name: 'Career Specialization, Productivity & Earnings', desc: 'Division of labor and why specialized expertise commands higher income; how tools and teamwork multiply productivity.' },
        { num: 4, name: 'Advanced Saving, Goal Timelines & Banking Systems', desc: 'Multi-goal budgeting using labeled envelopes; how banks utilize deposits to fund community loans; simple interest basics.' },
        { num: 5, name: 'Consumer Literacy, Claims & Contract Awareness', desc: 'Spotting packaging slack fill, reading net weight, calculating unit rates, and understanding return windows and warranties.' },
        { num: 6, name: 'Enterprise Building & Micro-Business Operations', desc: 'Startup equipment costs vs. recurring raw material expenses; cost-plus pricing, inventory logs, and reinvesting profit.' },
        { num: 7, name: 'Borrowing, Lending & The True Cost of Debt', desc: 'Structure of a loan: principal borrowed plus interest charge; evaluating productive debt vs. consumable debt.' },
        { num: 8, name: 'Digital Money, Cyber Protection & Civic Finance', desc: 'Dynamic merchant QR codes and electronic clearing; defending against phishing links; how taxes fund community infrastructure.' },
      ],
    },
    {
      grade: 4, age: '9–10 yrs', stage: 'Upper Primary', unitCount: '8 Units',
      title: 'Market Dynamics, Compounding & Risk Management',
      focus: 'Competitive Markets, Salary Slips, Simple vs. Compound Math, and Insurance Pools',
      bridge: 'Class 4 introduces compound math, insurance risk pools, and income statements. Class 5 expands this into full household cash flows, corporate stock ownership, and balance sheets.',
      units: [
        { num: 1, name: 'Advanced Currency, Large Numbers & Budget Math', desc: 'Managing transactions up to 2,000; multi-column ledgers (Inflow, Outflow, Balance); percentage discounts (10%, 25%, 50%) and GST.' },
        { num: 2, name: 'Markets, Competition & Price Dynamics', desc: 'How competition raises quality and lowers prices; risks of monopolies, market equilibrium, and total cost of ownership.' },
        { num: 3, name: 'Earnings, Human Capital & The Future of Work', desc: 'Gross stated compensation vs. Net take-home pay after tax and benefit deductions; automation and lifelong learning.' },
        { num: 4, name: 'Compound Interest, Banking Systems & Inflation Shields', desc: 'The compounding snowball effect and Rule of 72; checking vs. savings accounts, fixed deposits, and inflation awareness.' },
        { num: 5, name: 'Consumer Psychology, Advertising Ethics & Smart Contracts', desc: 'Identifying online dark patterns, fake countdown timers, influencer disclosures, and shrinkflation.' },
        { num: 6, name: 'Micro-Enterprise: Product Design, Operations & Margins', desc: 'Fixed overheads vs. variable unit costs; calculating breakeven volume, bulk wholesale sourcing, and 3-line Income Statements.' },
        { num: 7, name: 'Credit, Loans & Risk Management (Insurance Basics)', desc: 'The compounding danger of unpaid debt; credit score factors; insurance as collective risk pooling against disasters.' },
        { num: 8, name: 'Digital Payments, Cyber Defense & Public Economics', desc: 'Payment gateways, HTTPS encryption, instant interbank settlement, and defending against social engineering.' },
      ],
    },
    {
      grade: 5, age: '10–11 yrs', stage: 'Upper Primary', unitCount: '8 Units',
      title: 'Corporate Ownership, Working Capital & Macro Systems',
      focus: 'Household Cash Flows, Payment Rails, Assets, Public Corporations, and Balance Sheets',
      bridge: 'Class 5 introduces shares, balance sheets, and global rails. Class 6 transitions into hands-on operational literacy: everyday banking, evolution of money, simple interest formulas, ledgers, smart shopping, cyber defense, supervised UPI Circle, and caring for resources.',
      units: [
        { num: 1, name: 'The Family Budget, Fixed vs. Variable Costs & Ledgers', desc: 'Auditing household cash flows; 50/30/20 budgeting rule, tiered utility tariffs, sinking funds, and spreadsheet formulas.' },
        { num: 2, name: 'The Modern Banking Architecture & Payment Rails', desc: 'Commercial banks vs. central bank oversight; check clearance cycles and electronic transfer rails (ACH, RTGS, SWIFT).' },
        { num: 3, name: 'Saving vs. Investing: Intro to Assets & Growth', desc: 'Capital preservation vs. appreciation; productive income-generating assets vs. depreciating items; diversification.' },
        { num: 4, name: 'The Stock Market, Companies & Early Shares', desc: 'Corporate identity and fractional co-ownership through shares; IPOs, exchange order books, dividends, and index funds.' },
        { num: 5, name: 'Consumer Psychology, Advertising Traps & Data Privacy', desc: 'Price anchoring, decoy options, Buy Now Pay Later (BNPL) traps, Right to Repair, and digital data privacy.' },
        { num: 6, name: 'Business Finance, Cash Flow & Unit Economics', desc: 'Why profit does not equal cash flow; working capital, inventory turnover, and Assets = Liabilities + Equity.' },
        { num: 7, name: 'Debt Traps, Credit Ratings & Risk Insurance', desc: 'Loan amortization schedules, credit bureaus, and insurance policy structures (premiums, deductibles, coinsurance).' },
        { num: 8, name: 'Global Trade, Currencies, Taxation & Final Capstone', desc: 'Foreign exchange (Forex) markets, comparative advantage, progressive income tax brackets, and market bubbles.' },
      ],
    },
    {
      grade: 6, age: '11–12 yrs', stage: 'Middle School', unitCount: '10 Units (100 Sessions)',
      title: 'Everyday Banking, Simple Interest, Cyber Hygiene & UPI Circle',
      focus: 'Introductory Banking, Evolution of Money, Simple Interest (I = P × r × t), 50/40/10 Budgeting, Smart Shopping, Cyber Safety, UPI Circle & Asset Care',
      bridge: 'Class 6 builds complete operational competence across 100 guided sessions: introductory banking, currency value, simple interest math, budgeting, cyber defense, supervised UPI Circle, and resource stewardship. Class 7 builds seamlessly on this foundation with family banking (Credits/Debits & FDs/RDs), shrinkflation & price awareness, compound interest, introductory mutual & index funds, micro-ventures, consumer rights, and insurance.',
      units: [
        { num: 1, sessions: 'Sessions 1–10', name: 'Introduction to Everyday Banking', desc: 'Banks, zero-balance youth savings accounts, simple passbooks, cash/check/digital transfers, and parent controls.' },
        { num: 2, sessions: 'Sessions 11–20', name: 'Evolution of Money, Currency & Value', desc: 'From barter and early commodity money to RBI paper banknotes, anti-counterfeit security features, 3 jobs of money, and world currencies.' },
        { num: 3, sessions: 'Sessions 21–30', name: 'Percentages & Simple Interest Math', desc: 'Expressing rates cleanly, deriving Simple Interest (I = P × r × t), fractional month conversions (6/12 = 0.5 yrs), and calculating total maturity A = P + I.' },
        { num: 4, sessions: 'Sessions 31–40', name: 'Smart Goal Planning, Consistent Saving & Purchasing Power', desc: 'Pay Yourself First, steady weekly accumulation, emergency cushions, sinking funds, and defending real buying power against inflation.' },
        { num: 5, sessions: 'Sessions 41–50', name: 'Personal Budgeting & Money-In / Money-Out Trackers', desc: 'Spotlighting micro-spending leaks, logging multi-column ledgers (=SUM formulas), applying the 50/40/10 Jar Rule, and micro-venture net profit.' },
        { num: 6, sessions: 'Sessions 51–60', name: 'Needs, Wants & Smart Shopping Habits', desc: 'Functional utility vs. status signaling logos, unit pricing (Price ÷ Grams), exposing slack fill and shrinkflation, and the 48-Hour Cooling-Off Rule.' },
        { num: 7, sessions: 'Sessions 61–70', name: 'Daily Cyber Safety & Password Protection', desc: 'Strong unique 12–14+ character passphrases, 2FA (Know + Have + Are), phishing & typosquatting detection, HTTPS, public Wi-Fi defense, and least-privilege app audits.' },
        { num: 8, sessions: 'Sessions 71–80', name: 'Parent-Supervised Mobile Payments, UPI Circle & Verification', desc: 'UPI IDs, UPI Circle full/partial delegation caps, QR name & amount verification, rejecting collect-request scams, fair group splits, wallets vs. banks, and audio Soundboxes.' },
        { num: 9, sessions: 'Sessions 81–90', name: 'Caring for Belongings & Borrowing Etiquette', desc: 'Annual asset cost (Price ÷ Usable Years), electronics & battery hygiene, golden rules of borrowing, replacement integrity, ending chronic borrowing, Repair vs. Replace, and shared school care.' },
        { num: 10, sessions: 'Sessions 91–100', name: 'Grand Review & Class 6 Practical Simulation', desc: 'Four cumulative cross-unit reviews, four integrated real-life case studies, Pre-Graduation Benchmark, and the Junior Financial Master Quest.' },
      ],
    },
    {
      grade: 7, age: '12–13 yrs', stage: 'Middle School', unitCount: '10 Units (100 Sessions)',
      title: 'Family Banking, Compound Interest, Mutual Funds, Entrepreneurship & Consumer Rights',
      focus: 'Credits/Debits & FDs/RDs, Shrinkflation, Compound Interest, Mutual & Index Funds, Micro-Ventures, Digital Ad Defense, Smart Shopping, Consumer Rights, Insurance & Public Companies',
      bridge: 'Class 7 continues seamlessly from Class 6 across 100 sessions: advancing from passbooks to Credits/Debits & FDs/RDs, Simple to Compound Interest, introducing Mutual & Index Funds, micro-venture profit math, digital dark-pattern defense, warranties, risk/insurance, and public companies. Class 8 advances into MAB rules, NEFT/IMPS & UTR tracking, ATM hardware & skimmer defense, fiat currency & legal tender, human capital, the Rule of 72 & Index Funds, productive assets, school-fair startup math, stock markets & dividends, introductory loans & credit, and civic finance.',
      units: [
        { num: 1, sessions: 'Sessions 1–10', name: 'Everyday Family Banking & Saving Basics', desc: 'Family Savings & Joint Accounts, Credits vs. Debits, fixed bills vs. flexible spending, home electricity/water bills, FDs/RDs, and safe cheques.' },
        { num: 2, sessions: 'Sessions 11–20', name: 'Rising Prices, Shrinkflation & Smart Price Awareness', desc: 'Supply & demand price drivers, percentage price changes, shrinkflation, skimpflation, seasonal price cycles, and real vs. fake MRP discounts.' },
        { num: 3, sessions: 'Sessions 21–30', name: 'Compound Interest & The Power of Time', desc: 'Step-by-step 2- and 3-year Compound Interest tables, Simple vs. Compound growth, starting early, half-yearly compounding, and avoiding debt snowballs.' },
        { num: 4, sessions: 'Sessions 31–40', name: 'Simple Introduction to Mutual Funds & Index Funds', desc: "Pooling money in a Mutual Fund basket, spreading risk, the Fund Manager's role, Stock Indices (Nifty 50/Sensex), Index Funds, monthly SIPs, and patience." },
        { num: 5, sessions: 'Sessions 41–50', name: 'Earning, Income Streams & Micro-Entrepreneurship', desc: 'Salaries vs. business profits, active vs. passive income, Revenue − Expenses = Profit, fixed vs. variable costs, break-even points, and reinvesting profits.' },
        { num: 6, sessions: 'Sessions 51–60', name: 'Advertising Psychology & Digital Marketing Tactics', desc: 'Emotional identity triggers, celebrity authority bias, manufactured scarcity/FOMO, fake reviews, app dark patterns, the Attention Economy, and #Ad rules.' },
        { num: 7, sessions: 'Sessions 61–70', name: 'Smart Purchasing, Promotional Math & Circular Economy', desc: 'Multi-unit conversions (g/kg, ml/L), bulk spoilage traps, ingredient label audits, BOGO math, shelf psychology, coupons, and refurbished goods.' },
        { num: 8, sessions: 'Sessions 71–80', name: 'Consumer Rights, Proof of Purchase & Warranties', desc: 'Legal value of purchase receipts, store return/exchange policies, manufacturer warranties vs. accidental damage, extended warranty math, recalls, and complaints.' },
        { num: 9, sessions: 'Sessions 81–90', name: 'Understanding Risk, Insurance & Financial Protection', desc: 'Everyday financial risks, risk pooling, Policy/Premium/Sum Insured/Claim terms, deductibles & co-payments, health/life/motor/travel insurance, and IRDAI scam defense.' },
        { num: 10, sessions: 'Sessions 91–100', name: 'Public Companies, Index Funds & Class 7 Capstone', desc: 'Tracing everyday brands to public corporations, Consumer vs. Owner, quarterly reports, business growth drivers, Index Funds, CSR, and Class 7 Graduation Quest.' },
      ],
    },
    {
      grade: 8, age: '13–14 yrs', stage: 'Middle School', unitCount: '10 Units (100 Sessions)',
      title: 'Banking Operations, Fiat Currency, Index Funds, Stock Markets & Startup Math',
      focus: 'MAB & ATM Hardware, Fiat Legal Tender, Human Capital, Rule of 72 & Index Funds, Productive Assets, School-Fair Startups, Stock Markets & Dividends, Introductory Credit & Civic Finance',
      bridge: 'Class 8 bridges Middle School banking, fiat currency, human capital, Index Funds, stock market mechanics, school-fair startup math, and introductory credit across 100 sessions. Class 9 advances into digital payment gateways & tokenization, Sinking Funds & Insurance, Breakeven & small-business operations, Income Statements & Balance Sheets, Mutual Fund NAVs/TERs/SIPs, and Credit Bureau scoring.',
      units: [
        { num: 1, sessions: 'Sessions 1–10', name: 'Advanced Banking Operations, Transfers & ATM Hardware', desc: 'Minimum Average Balance (MAB) rules, fee schedules, NEFT/IMPS & UTR tracking, ATM safe/cassette/sensor anatomy & skimmers, NFC limits, e-Mandates, and premature FD math.' },
        { num: 2, sessions: 'Sessions 11–20', name: 'Modern Currency, Statutory Legal Tender & Everyday Exchange', desc: 'Fiat currency basics, statutory legal tender laws, keeping buying power over time, banknote security features, foreign travel exchange math, and damaged-note rules.' },
        { num: 3, sessions: 'Sessions 21–30', name: 'Human Capital & Earning Channels', desc: 'Connecting specialized skills, education, and deliberate practice to income channels: hourly wages, annual salaries, commissions, freelancing, and educational ROI.' },
        { num: 4, sessions: 'Sessions 31–40', name: 'Smart Saving, The Rule of 72 & Index Funds', desc: 'Saving vs. Investing, Risk & Reward ladder, staying calm during dips, Rule of 72 mental math, introducing Index Funds (Nifty 50 / S&P 500), low fees, and monthly SIPs.' },
        { num: 5, sessions: 'Sessions 41–50', name: 'Productive Assets vs. Depreciating Items', desc: 'Income-generating and appreciating assets vs. depreciating consumer goods; real estate yields vs. financial securities, collectibles speculation, IP royalties, and luxury liabilities.' },
        { num: 6, sessions: 'Sessions 51–60', name: 'School-Fair Business & Startup Math', desc: 'Sourcing & adding value, Direct Material Costs & Gross Profit, Cost-Plus Pricing (materials + labor + profit), Stall Overheads & Net Profit, Break-Even Items, Stock Lists, and Change Boxes.' },
        { num: 7, sessions: 'Sessions 61–70', name: 'How the Stock Market Works', desc: 'From private shops to public companies (IPOs & shares), how NSE/BSE exchanges match buyers and sellers, price movement drivers, stock quotes & tickers, Nifty 50/Sensex, and SEBI.' },
        { num: 8, sessions: 'Sessions 71–80', name: 'How Shareholders Earn & Evaluating Businesses', desc: 'Share Price Growth & Cash Dividends, dividend payout math, reinvesting dividends, simple company report cards (Sales, Costs, Profit), AGMs, and ethical businesses.' },
        { num: 9, sessions: 'Sessions 81–90', name: 'Introduction to Loans, Credit & Borrowing Responsibly', desc: 'Principal, Interest Rate, Tenure, Collateral, Good Debt vs. Bad Debt, total repayment math, shrinking loan balances, credit card Minimum Due traps, predatory apps, and Credit Scores.' },
        { num: 10, sessions: 'Sessions 91–100', name: 'Civic Finance & Junior Entrepreneurship Capstone', desc: "Government's economic role, public goods, direct vs. indirect taxes, Triple Bottom Line business ethics, and the 5-session school-fair micro-venture & Middle School capstone." },
      ],
    },
    {
      grade: 9, age: '14–15 yrs', stage: 'Secondary School', unitCount: '12 Units (120 Sessions)',
      title: 'Digital Banking, Breakeven Operations, Business Health, Index SIPs & Credit Mastery',
      focus: 'Payment Gateways & Auto-Sweep, Compound Yields (APR/APY), Sinking Funds & Insurance, Breakeven Operations, Business Financial Health, Consumer TCO, Mutual/Index Funds & SIPs, Credit Cards & Bureau Scoring',
      bridge: 'Class 9 builds practical secondary-school mastery across 120 sessions: digital payment protection, real compound yields, 3-layer Sinking Funds & Insurance, small-business breakeven, financial statement checkups, Mutual & Index Fund SIPs, and credit bureau scoring. Class 10 advances into Installment EMIs, Debt Avalanche vs. Snowball, Health/Life/Property Insurance, Asset Allocation & Retirement, Startup Scaling, Salary Slips, Income Tax Brackets, Consumer Law, and Education ROI.',
      units: [
        { num: 1, sessions: 'Sessions 1–10', name: 'Digital Banking Security, Online Gateways & Payment Protection', desc: 'Online payment gateways & tokenization, card processing fees (MDR), cross-border SWIFT transfers, chargebacks & zero-liability rules, teen milestones, Auto-Sweep FDs, and scam defense.' },
        { num: 2, sessions: 'Sessions 11–20', name: 'Compound Growth & Real-World Yield Comparisons', desc: 'Applying A = P(1 + r)^t, annual vs. half-yearly/quarterly compounding, Stated Rate (APR) vs. Effective Yield (APY), Nominal vs. Real Return, Lump-Sum vs. SIP, fee/tax drag, and debt compounding.' },
        { num: 3, sessions: 'Sessions 21–30', name: 'Sinking Funds & Insurance Protection', desc: 'The 3-Layer Safety Net (Sinking Funds, Emergency Funds, Insurance), 12-month expense calendars, digital goal vaults, Term Life vs. bundled plans, Family Floater health cover, NCB, and claims.' },
        { num: 4, sessions: 'Sessions 31–40', name: 'Breakeven Analysis & Small Business Operations', desc: 'Fixed Overheads vs. Variable Costs, Unit Contribution Margin & Ratio, Breakeven Units & Sales Revenue, Margin of Safety, Inventory Reorder Points, daily register reconciliation, and retention.' },
        { num: 5, sessions: 'Sessions 41–50', name: 'Understanding Business Financial Health', desc: "Income Statement waterfall, Gross & Net Profit Margins, Balance Sheet (Assets = Liabilities + Owners' Equity), short-term cash safety vs. heavy debt, cash flow vs. paper profit, and basic EPS/P/E." },
        { num: 6, sessions: 'Sessions 51–60', name: 'Smart Consumer Economics: Taxes, Contracts & Major Purchases', desc: 'GST breakdowns & Gross vs. Net Take-Home Pay, contract & auto-renewal fine print, Total Cost of Ownership (TCO), New vs. Refurbished vs. Used, drip pricing rights, and verified giving.' },
        { num: 7, sessions: 'Sessions 61–70', name: 'Pooled Investing: How Mutual Funds Work', desc: 'Mutual Fund trust protection (AMC, Trustees, Custodian), Net Asset Value (NAV), open vs. closed-ended funds, Total Expense Ratio (TER), Direct vs. Regular plans, and Equity/Debt/Hybrid categories.' },
        { num: 8, sessions: 'Sessions 71–80', name: 'Index Funds, Market Baskets & Low-Cost Investing', desc: "How Nifty 50 & S&P 500 are built, Market-Cap vs. Equal weighting, SPIVA evidence, tracking error, Index Mutual Funds vs. ETFs, global indexing, and Warren Buffett's 90/10 model." },
        { num: 9, sessions: 'Sessions 81–90', name: 'Systematic Investment Plans (SIPs) & Navigating Volatility', desc: 'Multi-month Rupee/Dollar-Cost Averaging math, why market timing fails, corrections vs. bear markets, automated SIP pipelines, Step-Up SIPs, annual rebalancing, and behavioral biases.' },
        { num: 10, sessions: 'Sessions 91–100', name: 'Credit Cards & Revolving Debt Mechanics', desc: 'Revolving credit lines vs. installment loans, billing cycles & grace periods, daily interest math (DPR), Minimum Payment traps, cash advance fees, reward-card math, and virtual cards/chargebacks.' },
        { num: 11, sessions: 'Sessions 101–110', name: 'Credit Bureaus & Credit Score Mastery', desc: 'How CIBIL, Experian, Equifax & TransUnion work, the 5 scoring pillars (35% Payment History, 30% Utilization, 15% Age, 10% Mix, 10% Inquiries), disputing errors, and mortgage rate savings.' },
        { num: 12, sessions: 'Sessions 111–120', name: 'Cross-Unit Review & Class 9 Financial Master Capstone', desc: 'Comprehensive review across Units 1–11, three integrated life & business case studies, and the Class 9 Graduation Capstone Quest.' },
      ],
    },
    {
      grade: 10, age: '15–16 yrs', stage: 'Secondary School', unitCount: '12 Units (120 Sessions)',
      title: 'EMIs, Debt Elimination, Unbundled Insurance, Asset Allocation, Taxes & Consumer Law',
      focus: 'Installment EMIs & 28/36 DTI, Debt Avalanche vs. Snowball, Health/Life/Property Insurance, Asset Allocation & Retirement, Startup Scaling (CAC/LTV), Salary Slips, Income Tax Slabs, Consumer Law & Economic Citizenship',
      bridge: 'Class 10 completes the Secondary Financial Master journey across 120 sessions—uniting installment borrowing & Avalanche debt elimination, comprehensive Health/Life/Property insurance, Asset Allocation & retirement pillars, startup scaling, salary slips, progressive income tax brackets, consumer & cyber law, education ROI, and economic citizenship (with Classes 11 & 12 coming soon).',
      units: [
        { num: 1, sessions: 'Sessions 1–10', name: 'Installment Loans, EMIs & Smart Borrowing', desc: 'EMI principal-interest splits, 10-year vs. 20-year tenure interest math, Fixed vs. Floating rates, extra principal prepayments, the 20/4/10 auto rule, 28/36 DTI rule, and avoiding BNPL traps.' },
        { num: 2, sessions: 'Sessions 11–20', name: 'Systematic Debt Elimination: Avalanche vs. Snowball', desc: 'Building a Debt Stack inventory, Debt Avalanche (highest APR first) vs. Debt Snowball (smallest balance first), starter emergency buffer, budget scavenging, and creditor rate negotiation.' },
        { num: 3, sessions: 'Sessions 21–30', name: 'Health & Life Insurance Protection', desc: 'Health risk pooling, Deductibles, Copays, 80/20 Coinsurance, Out-of-Pocket Maximums, In-Network hospitals, HSAs, DIME life coverage sizing, Buy Term & Invest the Difference, and Beneficiaries.' },
        { num: 4, sessions: 'Sessions 31–40', name: 'Property, Vehicle & Liability Insurance', desc: 'Mandatory Third-Party vs. Comprehensive motor cover, IDV & Zero-Depreciation add-ons, Uninsured Motorist & NCB, Dwelling vs. Contents (Replacement Cost vs. ACV), Renters, Umbrella, and Travel cover.' },
        { num: 5, sessions: 'Sessions 41–50', name: 'Wealth Building: Asset Allocation, Rebalancing & Retirement Basics', desc: 'Equities, Debt & Gold allocation, 80–90% low-cost Index Core, Annual Rebalancing, 3-Bucket Glide Paths, starting at age 22 vs. 35, EPF/PPF/NPS, and defeating Lifestyle Creep.' },
        { num: 6, sessions: 'Sessions 51–60', name: 'Small Business & Entrepreneurship: Scaling, Marketing & Digital Presence', desc: 'MVP validation, Bootstrapping vs. Debt vs. Equity dilution, CAC vs. LTV math, Economies of Scale, Google Business Profile & omnichannel selling, Udyam MSME & GST compliance, and Trademarks/Copyrights.' },
        { num: 7, sessions: 'Sessions 61–70', name: 'Reading a Salary Slip: Gross vs. Net Income', desc: 'Headline CTC vs. Gross Pay vs. Net Take-Home Pay, statutory tax withholdings (TDS/PAYE), pension/PF deductions, voluntary health & employer retirement matching, Form W-2/Form 16, and Total Compensation.' },
        { num: 8, sessions: 'Sessions 71–80', name: 'Personal Income Tax: Brackets & Calculations', desc: 'Civic tax infrastructure, progressive tax brackets, Marginal vs. Effective tax rates, Tax Deductions vs. Tax Credits, Short-Term vs. Long-Term Capital Gains, indirect GST/VAT, and Avoidance vs. Evasion.' },
        { num: 9, sessions: 'Sessions 81–90', name: 'Consumer Rights, Cyber Law & Financial Dispute Resolution', desc: 'The 6 statutory consumer rights, puffery vs. misleading ads & dark patterns, 1930 Cyber Helpline & RBI Ombudsman, Evidence Files, 4-step escalation ladder, e-Daakhil Commissions, quality marks, and privacy.' },
        { num: 10, sessions: 'Sessions 91–100', name: 'Education Financing & Career Return on Investment', desc: 'Analyzing degree ROI & opportunity cost, the 2+2 community college transfer strategy, paid skilled trade apprenticeships, merit & need-based scholarships, education loans & moratoriums, and EMI management.' },
        { num: 11, sessions: 'Sessions 101–110', name: 'Economic Citizenship: Inflation, Interest Rates & Digital Economy', desc: 'RBI Repo Rate & inflation, Supply & Demand shifts, Government Budgets & Fiscal Deficits, Exports/Imports & Forex Reserves, UPI & CBDC (Digital Rupee), avoiding F&O/crypto traps, and 7 Lifetime Principles.' },
        { num: 12, sessions: 'Sessions 111–120', name: 'Cross-Unit Review & Class 10 Graduation Capstone', desc: 'Comprehensive review across Units 1–11, three integrated adulting & venture case studies, and the Class 10 Secondary Financial Master Graduation Capstone.' },
      ],
    },
    { grade: 11, comingSoon: true },
    { grade: 12, comingSoon: true },
  ];

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function renderGrade(gradeNum) {
    if (gradeNum === 11 || gradeNum === 12) gradeNum = 1;
    const tabsEl = document.getElementById('grade-tabs-container');
    const stageEl = document.getElementById('grade-detail-stage');
    if (!tabsEl || !stageEl) return;

    tabsEl.innerHTML = K12_CURRICULUM.map((item) => {
      if (item.comingSoon) {
        return `
          <button type="button" disabled class="grade-tab">
            <span class="grade-tab-name">Class ${item.grade}</span>
            <span class="grade-tab-sub">Soon</span>
          </button>
        `;
      }
      return `
        <button type="button" data-grade="${item.grade}" class="grade-tab ${item.grade === gradeNum ? 'is-selected' : ''}">
          <span class="grade-tab-name">Class ${item.grade}</span>
          <span class="grade-tab-sub">${item.age}</span>
        </button>
      `;
    }).join('');

    tabsEl.querySelectorAll('button[data-grade]').forEach((btn) => {
      btn.addEventListener('click', () => renderGrade(parseInt(btn.dataset.grade, 10)));
    });

    const data = K12_CURRICULUM.find((c) => c.grade === gradeNum && !c.comingSoon) || K12_CURRICULUM[0];
    const primaryNoticeHtml =
      gradeNum >= 1 && gradeNum <= 5
        ? `
        <div class="primary-notice">
          <span>Note: The curriculum for Classes 1–5 will be updated soon.</span>
        </div>
      `
        : '';

    stageEl.innerHTML = `
      ${primaryNoticeHtml}
      <div class="grade-banner">
        <div>
          <h2 class="grade-banner-title">Class ${data.grade}: ${data.title}</h2>
          <p class="grade-banner-focus"><strong>Core Focus:</strong> ${data.focus}</p>
        </div>
      </div>

      <div class="units-grid">
        ${data.units
          .map(
            (u, idx) => `
          <article class="unit-card" style="--u-delay: ${idx * 45}ms;">
            <div class="unit-card-top">
              <span class="unit-num-pill">Unit ${u.num}</span>
              <span class="unit-sessions">${u.sessions || '15-Min Sessions'}</span>
            </div>
            <h3 class="unit-title">${u.name}</h3>
            <p class="unit-desc">${u.desc}</p>
          </article>
        `
          )
          .join('')}
      </div>

      <div class="bridge-card">
        <div class="bridge-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="6" r="3" />
            <path d="M6 15V9a3 3 0 0 1 3-3h6" />
          </svg>
        </div>
        <div>
          <h4 class="bridge-title">Curriculum Bridge &amp; Progression</h4>
          <p class="bridge-text">${data.bridge}</p>
        </div>
      </div>
    `;

    // Cursor spotlight on newly rendered unit cards (rAF-throttled)
    stageEl.querySelectorAll('.unit-card').forEach((card) => {
      let spotRaf = 0;
      let lastE = null;
      card.addEventListener(
        'mousemove',
        (e) => {
          lastE = e;
          if (spotRaf) return;
          spotRaf = requestAnimationFrame(() => {
            spotRaf = 0;
            if (!lastE) return;
            const r = card.getBoundingClientRect();
            const mx = (((lastE.clientX - r.left) / Math.max(1, r.width)) * 100).toFixed(1);
            const my = (((lastE.clientY - r.top) / Math.max(1, r.height)) * 100).toFixed(1);
            card.style.setProperty('--mx', `${mx}%`);
            card.style.setProperty('--my', `${my}%`);
          });
        },
        { passive: true }
      );
    });
  }

  function initFinaleAndNavbar() {
    const splitNav = document.getElementById('split-nav');
    const finaleTrack = document.getElementById('finale-track');
    const treasureWrap = document.getElementById('finale-treasure-wrap');
    const frostedFooter = document.getElementById('frosted-footer');

    // Trigger split-rod navbar entrance shortly after page load
    setTimeout(() => {
      if (splitNav) splitNav.classList.add('is-active');
    }, 220);

    if (!finaleTrack || !treasureWrap || !frostedFooter) return;

    let targetP = 0;
    let currentP = 0;
    let rafId = null;
    let lastTime = 0;
    let scrollable = Math.max(1, finaleTrack.offsetHeight - window.innerHeight);

    function updateMetrics() {
      scrollable = Math.max(1, finaleTrack.offsetHeight - window.innerHeight);
      updateTarget();
    }

    function updateTarget() {
      const rect = finaleTrack.getBoundingClientRect();
      targetP = clamp01(-rect.top / scrollable);
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFinale);
      }
    }

    function renderFinale(now) {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;
      currentP = lerp(currentP, targetP, 1 - Math.exp(-12 * dt));

      const riseP = 1 - Math.pow(1 - clamp01((currentP - 0.14) / 0.80), 3);
      const footerY = (1 - riseP) * 105;
      frostedFooter.style.transform = `translate3d(0, ${footerY.toFixed(2)}%, 0)`;

      const tScale = 1 - riseP * 0.12;
      const tShiftY = -riseP * 34;
      treasureWrap.style.transform = `translate3d(0, ${tShiftY.toFixed(1)}px, 0) scale(${tScale.toFixed(3)})`;

      if (splitNav) {
        splitNav.classList.toggle('is-active', currentP < 0.16);
      }

      if (Math.abs(targetP - currentP) > 0.0005) {
        rafId = requestAnimationFrame(renderFinale);
      } else {
        rafId = null;
      }
    }

    window.addEventListener('scroll', updateTarget, { passive: true });
    window.addEventListener('resize', updateMetrics, { passive: true });
    updateTarget();
  }

  window.addEventListener('DOMContentLoaded', () => {
    const requested = parseInt(new URLSearchParams(window.location.search).get('class'), 10);
    renderGrade(requested >= 1 && requested <= 12 ? requested : 1);
    initFinaleAndNavbar();
  });
})();
