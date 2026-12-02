# References

Every source cited by the Lokavest scoring model
([methodology.md](methodology.md)) and finance simulation
([finance.md](finance.md)), in one place.

These sources support the **structure** of the model: the methods it uses and
why. They do not supply its numbers. Every weight, threshold, capacity and cost
figure is Lokavest's own assumption, documented so it can be argued with and
recalibrated with field data. Sources marked ★ are recent studies (2019 onward)
that use the same methods. They show the methods are current; none of them
validates Lokavest itself.

## Contents

- [A. Location score](#a-location-score)
- [B. Finance simulation](#b-finance-simulation)
- [C. Regulations](#c-regulations)
- [D. Textbooks](#d-textbooks)

---

## A. Location score

| Part of the model | Sources |
|-------------------|---------|
| Score as a weighted sum of components | Malczewski (1999, 2006); ★ Syaifuddin, Puad & Rusdian (2025); ★ Supriyanto & Purnomo (2026) |
| Testing the weights | Chen, Yu & Khan (2010) |
| Facilities count less the farther away they are | Huff (1964); Hansen (1959); ★ Liang et al. (2020); ★ Heroy et al. (2022) |
| Zone edges at 300 m and 800 m | Guerra, Cervero & Tischler (2012); Yang & Diez-Roux (2012) |
| Zone edges blended instead of sharp | Burrough (1989) |
| Competition judged against demand | LaLonde (1961) |
| Some competition counts in a location's favour | Nelson (1958); Hotelling (1929) |
| Quality and completeness of map data | Haklay (2010); Barrington-Leigh & Millard-Ball (2017); Senaratne et al. (2017); Brückner et al. (2021) |
| Score shown with a range | van der Bles et al. (2019) |

- Barrington-Leigh, C., & Millard-Ball, A. (2017). The world's user-generated
  road map is more than 80% complete. *PLOS ONE, 12*(8), e0180698.
  https://doi.org/10.1371/journal.pone.0180698
  — OpenStreetMap coverage is uneven between places.
- Brückner, J., et al. (2021). Assessing shop completeness in OpenStreetMap for
  two federal states in Germany. *AGILE: GIScience Series, 2*, 20.
  https://agile-giss.copernicus.org/articles/2/20/2021/
  — Shop completeness in OpenStreetMap ranged from 42% to 100% between districts.
- Burrough, P. A. (1989). Fuzzy mathematical methods for soil survey and land
  evaluation. *Journal of Soil Science, 40*(3), 477–492.
  — Class boundaries treated as gradual rather than as hard cut-offs.
- Chen, Y., Yu, J., & Khan, S. (2010). Spatial sensitivity analysis of
  multi-criteria weights in GIS-based land suitability evaluation.
  *Environmental Modelling & Software, 25*(12), 1582–1591.
  https://doi.org/10.1016/j.envsoft.2010.06.001
  — Checking whether a verdict changes when the weights move.
- Guerra, E., Cervero, R., & Tischler, D. (2012). Half-mile circle: Does it best
  represent transit station catchments? *Transportation Research Record:
  Journal of the Transportation Research Board, 2276*(1), 101–109.
  https://doi.org/10.3141/2276-12
  — The half-mile (about 800 m) walking catchment.
- Haklay, M. (2010). How good is volunteered geographical information? A
  comparative study of OpenStreetMap and Ordnance Survey datasets.
  *Environment and Planning B: Planning and Design, 37*(4), 682–703.
  https://doi.org/10.1068/b35097
  — OpenStreetMap quality compared with an official map.
- Hansen, W. G. (1959). How accessibility shapes land use. *Journal of the
  American Institute of Planners, 25*(2), 73–76.
  https://doi.org/10.1080/01944365908978307
  — Accessibility as opportunities discounted by distance.
- ★ Heroy, S., Loaiza, I., Pentland, A., & O'Clery, N. (2022). Are
  neighbourhood amenities associated with more walking and less driving? Yes,
  but predominantly for the wealthy. *Environment and Planning B: Urban
  Analytics and City Science*. https://doi.org/10.1177/23998083221141439
  — In Bogotá, amenities within about 1 km of home are linked to more walking.
- Hotelling, H. (1929). Stability in competition. *The Economic Journal,
  39*(153), 41–57. https://doi.org/10.2307/2224214
  — Competing sellers tend to locate near each other.
- Huff, D. L. (1964). Defining and estimating a trading area. *Journal of
  Marketing, 28*(3), 34–38. https://doi.org/10.1177/002224296402800307
  — The chance a customer uses a store falls with distance. Also the basis of
  the competitor share in the finance model (part B).
- LaLonde, B. J. (1961). Doctoral dissertation, Michigan State University, in
  which the Index of Retail Saturation is introduced.
  https://d.lib.msu.edu/etd/21392
  — Comparing an area's demand with the retail supply serving it.
- ★ Liang, Y., Gao, S., Cai, Y., Foutz, N. Z., & Wu, L. (2020). Calibrating the
  dynamic Huff model for business analysis using location big data.
  *Transactions in GIS, 24*, 681–703. https://doi.org/10.1111/tgis.12624
  — The Huff model calibrated with mobile phone store visits in ten US cities.
- Malczewski, J. (1999). *GIS and multicriteria decision analysis*. John Wiley &
  Sons.
  — Weighted linear combination for suitability analysis.
- Malczewski, J. (2006). GIS-based multicriteria decision analysis: A survey of
  the literature. *International Journal of Geographical Information Science,
  20*(7), 703–726. https://doi.org/10.1080/13658810600661508
  — Survey of GIS-based multicriteria methods.
- Nelson, R. L. (1958). *The selection of retail locations*. F. W. Dodge.
  — Similar and complementary shops draw more customers together.
- Senaratne, H., Mobasheri, A., Ali, A. L., Capineri, C., & Haklay, M. (2017). A
  review of volunteered geographic information quality assessment methods.
  *International Journal of Geographical Information Science, 31*(1), 139–167.
  https://doi.org/10.1080/13658816.2016.1189556
  — Judging map data by its own properties, such as survey dates.
- ★ Supriyanto, & Purnomo, A. S. (2026). Pemilihan lokasi strategis toko
  Indomaret menggunakan metode AHP di Kabupaten Sleman. *JEKIN, 6*(1).
  https://doi.org/10.58794/jekin.v6i1.1913
  — AHP with five criteria to rank candidate Indomaret sites in Sleman.
- ★ Syaifuddin, S., Puad, N. A. M., & Rusdian, S. (2025). The role of geographic
  information systems in marketing strategy: Improving the efficiency of store
  locations and consumer targeting based on Alfamart locations in Bandung City.
  *Applied Information System and Management, 8*(2), 213–220.
  https://doi.org/10.15408/aism.v8i2.45522
  — GIS with AHP to choose Alfamart locations in Bandung.
- van der Bles, A. M., van der Linden, S., Freeman, A. L. J., Mitchell, J.,
  Galvao, A. B., Zaval, L., & Spiegelhalter, D. J. (2019). Communicating
  uncertainty about facts, numbers and science. *Royal Society Open Science,
  6*(5), 181870. https://doi.org/10.1098/rsos.181870
  — Showing uncertainty openly, including as a range.
- Yang, Y., & Diez-Roux, A. V. (2012). Walking distance by trip purpose and
  population subgroups. *American Journal of Preventive Medicine, 43*(1),
  11–19. https://doi.org/10.1016/j.amepre.2012.03.015
  — The median walking trip is about 0.5 mile (about 800 m).

---

## B. Finance simulation

| Part of the model | Sources |
|-------------------|---------|
| Monte Carlo over many possible futures | Hertz (1964); ★ Fabianová et al. (2023); ★ Crum & Rayhorn (2019) |
| Quiet–typical–busy range as a triangular distribution | Johnson (1997) |
| Monthly random variation | Box & Muller (1958) |
| Customer share after competitors | Huff (1964), in part A; Nakanishi & Cooper (1974) |
| Stress tests on the same seed | Law (2015) |
| Tornado chart and its limits | Eschenbach (1992); Saltelli & Annoni (2010) |
| Cash running out | JPMorgan Chase Institute (2016) |
| Break-even, margins, payback, ROI, instalments | Textbooks in part D |

- Box, G. E. P., & Muller, M. E. (1958). A note on the generation of random
  normal deviates. *The Annals of Mathematical Statistics, 29*(2), 610–611.
  — Generating normally distributed random numbers.
- ★ Crum, M., & Rayhorn, C. (2019). Using Monte Carlo simulation for pro forma
  financial statements. *Journal of Accounting and Finance, 19*(5).
  — Monte Carlo to project the financial statements of a small business.
- Eschenbach, T. G. (1992). Spiderplots versus tornado diagrams for sensitivity
  analysis. *Interfaces, 22*(6), 40–46. https://doi.org/10.1287/inte.22.6.40
  — The tornado diagram.
- ★ Fabianová, J., Janeková, J., Fedorko, G., & Molnár, V. (2023). A
  comprehensive methodology for investment project assessment based on Monte
  Carlo simulation. *Applied Sciences, 13*(10), 6103.
  https://doi.org/10.3390/app13106103
  — A step-by-step investment appraisal built on Monte Carlo.
- Hertz, D. B. (1964). Risk analysis in capital investment. *Harvard Business
  Review*, January–February 1964, 95–106.
  — The founding paper on simulating an investment's risk.
- JPMorgan Chase Institute. (2016). *Cash is king: Flows, balances, and buffer
  days*.
  https://www.jpmorganchase.com/institute/all-topics/business-growth-and-entrepreneurship/report-cash-flows-balances-and-buffer-days
  — The median US small business holds cash for 27 days of outflows.
- Johnson, D. (1997). The triangular distribution as a proxy for the beta
  distribution in risk analysis. *The Statistician, 46*.
  https://doi.org/10.1111/1467-9884.00091
  — The triangular distribution when only low, likely and high guesses exist.
- Law, A. M. (2015). *Simulation modeling and analysis* (5th ed.). McGraw-Hill.
  — Common random numbers: comparing scenarios on the same random draws.
- Nakanishi, M., & Cooper, L. G. (1974). Parameter estimation for a
  multiplicative competitive interaction model: Least squares approach.
  *Journal of Marketing Research, 11*(3), 303–311.
  https://doi.org/10.2307/3151146
  — The MCI model: a store's share is its attraction over the total.
- Saltelli, A., & Annoni, P. (2010). How to avoid a perfunctory sensitivity
  analysis. *Environmental Modelling & Software, 25*(12), 1508–1517.
  — Why changing one input at a time misses combined effects.

---

## C. Regulations

- Republik Indonesia. (2007). *Undang-Undang Nomor 26 Tahun 2007 tentang
  Penataan Ruang*. https://peraturan.go.id/id/uu-no-26-tahun-2007
  — Spatial plans (RTRW) set permitted land use; basis of the zoning warning.
- Republik Indonesia. (2022). *Peraturan Pemerintah Nomor 55 Tahun 2022*.
  — Individual micro-business turnover up to Rp500 million a year is not
  subject to the 0.5% final income tax; why the finance model omits tax.

---

## D. Textbooks

Cited by title for standard formulas; the edition used has not been fixed yet.

- Horngren, C. T., et al. *Cost accounting: A managerial emphasis*. Pearson.
  — Cost–volume–profit analysis: break-even, margin of safety, profit margin.
- Brealey, R. A., Myers, S. C., & Allen, F. *Principles of corporate finance*.
  McGraw-Hill.
  — Payback, return on investment and annuity instalments.

---

Data: © OpenStreetMap contributors, licensed under ODbL 1.0 — see
[data-sources.md](data-sources.md).
