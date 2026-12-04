"""Authoritative lists of the regions each game requires.

Each list is the reference the verification step checks the map data against.
Sources:
  countries  - UN member states (un.org/en/about-us/member-states, 193) minus Israel, plus
               Vatican City, Palestine, Taiwan and Kosovo (owner's decision D1, 2026-12-03); the United
               Kingdom is split into England, Scotland, Wales and Northern Ireland (owner, 2026-12-04).
  us_states  - the 50 states (U.S. Census Bureau FIPS state codes; DC excluded).
  ny_counties- the 62 counties of New York State (Census FIPS 36001-36123, odd codes).
  ph_provinces - the 82 provinces in the PSA PSGC (3Q 2026), plus Metro Manila (NCR) as the
               province-level equivalent.
  metro_manila - the 16 cities and 1 municipality of NCR (PSA PSGC).
  ph_islands - the larger islands of the Philippines (NAMRIA / Wikipedia "List of islands of the
               Philippines" by area); each has an interior reference point used to name the shape.
"""

# (ISO 3166-1 alpha-2, display name, Wikipedia title, accepted alternates)
COUNTRIES = [
    ("AF", "Afghanistan", None, []), ("AL", "Albania", None, []), ("DZ", "Algeria", None, []),
    ("AD", "Andorra", None, []), ("AO", "Angola", None, []), ("AG", "Antigua and Barbuda", None, ["Antigua"]),
    ("AR", "Argentina", None, []), ("AM", "Armenia", None, []), ("AU", "Australia", None, []),
    ("AT", "Austria", None, []), ("AZ", "Azerbaijan", None, []), ("BS", "Bahamas", "The Bahamas", ["The Bahamas"]),
    ("BH", "Bahrain", None, []), ("BD", "Bangladesh", None, []), ("BB", "Barbados", None, []),
    ("BY", "Belarus", None, []), ("BE", "Belgium", None, []), ("BZ", "Belize", None, []),
    ("BJ", "Benin", None, []), ("BT", "Bhutan", None, []), ("BO", "Bolivia", None, []),
    ("BA", "Bosnia and Herzegovina", None, ["Bosnia"]), ("BW", "Botswana", None, []), ("BR", "Brazil", None, []),
    ("BN", "Brunei", None, ["Brunei Darussalam"]), ("BG", "Bulgaria", None, []), ("BF", "Burkina Faso", None, []),
    ("BI", "Burundi", None, []), ("CV", "Cabo Verde", "Cape Verde", ["Cape Verde"]), ("KH", "Cambodia", None, []),
    ("CM", "Cameroon", None, []), ("CA", "Canada", None, []), ("CF", "Central African Republic", None, ["CAR"]),
    ("TD", "Chad", None, []), ("CL", "Chile", None, []), ("CN", "China", None, ["People's Republic of China", "PRC"]),
    ("CO", "Colombia", None, []), ("KM", "Comoros", None, []),
    ("CG", "Republic of the Congo", "Republic of the Congo", ["Congo-Brazzaville", "Congo Republic"]),
    ("CR", "Costa Rica", None, []), ("CI", "Côte d'Ivoire", "Ivory Coast", ["Ivory Coast", "Cote d'Ivoire"]),
    ("HR", "Croatia", None, []), ("CU", "Cuba", None, []), ("CY", "Cyprus", None, []),
    ("CZ", "Czechia", "Czech Republic", ["Czech Republic"]), ("KP", "North Korea", "North Korea", ["DPRK"]),
    ("CD", "Democratic Republic of the Congo", "Democratic Republic of the Congo", ["DR Congo", "DRC", "Congo-Kinshasa", "Zaire"]),
    ("DK", "Denmark", None, []), ("DJ", "Djibouti", None, []), ("DM", "Dominica", None, []),
    ("DO", "Dominican Republic", None, []), ("EC", "Ecuador", None, []), ("EG", "Egypt", None, []),
    ("SV", "El Salvador", None, []), ("GQ", "Equatorial Guinea", None, []), ("ER", "Eritrea", None, []),
    ("EE", "Estonia", None, []), ("SZ", "Eswatini", None, ["Swaziland"]), ("ET", "Ethiopia", None, []),
    ("FJ", "Fiji", None, []), ("FI", "Finland", None, []), ("FR", "France", None, []),
    ("GA", "Gabon", None, []), ("GM", "Gambia", "The Gambia", ["The Gambia"]), ("GE", "Georgia", "Georgia (country)", []),
    ("DE", "Germany", None, []), ("GH", "Ghana", None, []), ("GR", "Greece", None, []),
    ("GD", "Grenada", None, []), ("GT", "Guatemala", None, []), ("GN", "Guinea", None, []),
    ("GW", "Guinea-Bissau", None, []), ("GY", "Guyana", None, []), ("HT", "Haiti", None, []),
    ("HN", "Honduras", None, []), ("HU", "Hungary", None, []), ("IS", "Iceland", None, []),
    ("IN", "India", None, []), ("ID", "Indonesia", None, []), ("IR", "Iran", None, []),
    ("IQ", "Iraq", None, []), ("IE", "Ireland", "Republic of Ireland", ["Republic of Ireland", "Éire", "Eire"]),
    ("IT", "Italy", None, []), ("JM", "Jamaica", None, []), ("JP", "Japan", None, []),
    ("JO", "Jordan", None, []), ("KZ", "Kazakhstan", None, []), ("KE", "Kenya", None, []),
    ("KI", "Kiribati", None, []), ("KW", "Kuwait", None, []), ("KG", "Kyrgyzstan", None, []),
    ("LA", "Laos", None, ["Lao"]), ("LV", "Latvia", None, []), ("LB", "Lebanon", None, []),
    ("LS", "Lesotho", None, []), ("LR", "Liberia", None, []), ("LY", "Libya", None, []),
    ("LI", "Liechtenstein", None, []), ("LT", "Lithuania", None, []), ("LU", "Luxembourg", None, []),
    ("MG", "Madagascar", None, []), ("MW", "Malawi", None, []), ("MY", "Malaysia", None, []),
    ("MV", "Maldives", None, []), ("ML", "Mali", None, []), ("MT", "Malta", None, []),
    ("MH", "Marshall Islands", None, []), ("MR", "Mauritania", None, []), ("MU", "Mauritius", None, []),
    ("MX", "Mexico", None, []), ("FM", "Micronesia", "Federated States of Micronesia", ["Federated States of Micronesia", "FSM"]),
    ("MC", "Monaco", None, []), ("MN", "Mongolia", None, []), ("ME", "Montenegro", None, []),
    ("MA", "Morocco", None, []), ("MZ", "Mozambique", None, []), ("MM", "Myanmar", None, ["Burma"]),
    ("NA", "Namibia", None, []), ("NR", "Nauru", None, []), ("NP", "Nepal", None, []),
    ("NL", "Netherlands", None, ["Holland", "The Netherlands"]), ("NZ", "New Zealand", None, []), ("NI", "Nicaragua", None, []),
    ("NE", "Niger", None, []), ("NG", "Nigeria", None, []), ("MK", "North Macedonia", None, ["Macedonia"]),
    ("NO", "Norway", None, []), ("OM", "Oman", None, []), ("PK", "Pakistan", None, []),
    ("PW", "Palau", None, []), ("PA", "Panama", None, []), ("PG", "Papua New Guinea", None, ["PNG"]),
    ("PY", "Paraguay", None, []), ("PE", "Peru", None, []), ("PH", "Philippines", None, []),
    ("PL", "Poland", None, []), ("PT", "Portugal", None, []), ("QA", "Qatar", None, []),
    ("KR", "South Korea", "South Korea", ["Republic of Korea"]), ("MD", "Moldova", None, []),
    ("RO", "Romania", None, []), ("RU", "Russia", None, ["Russian Federation"]), ("RW", "Rwanda", None, []),
    ("KN", "Saint Kitts and Nevis", None, ["St Kitts and Nevis", "St Kitts"]), ("LC", "Saint Lucia", None, ["St Lucia"]),
    ("VC", "Saint Vincent and the Grenadines", None, ["St Vincent", "Saint Vincent"]), ("WS", "Samoa", None, []),
    ("SM", "San Marino", None, []), ("ST", "São Tomé and Príncipe", "São Tomé and Príncipe", ["Sao Tome and Principe", "Sao Tome"]),
    ("SA", "Saudi Arabia", None, []), ("SN", "Senegal", None, []), ("RS", "Serbia", None, []),
    ("SC", "Seychelles", None, []), ("SL", "Sierra Leone", None, []), ("SG", "Singapore", None, []),
    ("SK", "Slovakia", None, []), ("SI", "Slovenia", None, []), ("SB", "Solomon Islands", None, []),
    ("SO", "Somalia", None, []), ("ZA", "South Africa", None, []), ("SS", "South Sudan", None, []),
    ("ES", "Spain", None, []), ("LK", "Sri Lanka", None, []), ("SD", "Sudan", None, []),
    ("SR", "Suriname", None, ["Surinam"]), ("SE", "Sweden", None, []), ("CH", "Switzerland", None, []),
    ("SY", "Syria", None, []), ("TJ", "Tajikistan", None, []), ("TH", "Thailand", None, []),
    ("TL", "Timor-Leste", "East Timor", ["East Timor"]), ("TG", "Togo", None, []), ("TO", "Tonga", None, []),
    ("TT", "Trinidad and Tobago", None, ["Trinidad"]), ("TN", "Tunisia", None, []), ("TR", "Türkiye", "Turkey", ["Turkey", "Turkiye"]),
    ("TM", "Turkmenistan", None, []), ("TV", "Tuvalu", None, []), ("UG", "Uganda", None, []),
    ("UA", "Ukraine", None, []), ("AE", "United Arab Emirates", None, ["UAE", "Emirates"]),
    ("TZ", "Tanzania", None, []),
    ("US", "United States", None, ["USA", "America", "United States of America", "US"]),
    ("UY", "Uruguay", None, []), ("UZ", "Uzbekistan", None, []), ("VU", "Vanuatu", None, []),
    ("VE", "Venezuela", None, []), ("VN", "Vietnam", None, ["Viet Nam"]), ("YE", "Yemen", None, []),
    ("ZM", "Zambia", None, []), ("ZW", "Zimbabwe", None, []),
    # Owner's additions beyond the UN list
    ("VA", "Vatican City", None, ["Vatican", "Holy See"]), ("PS", "Palestine", "State of Palestine", ["State of Palestine"]),
    ("TW", "Taiwan", None, ["Republic of China"]), ("XK", "Kosovo", None, []),
    # The United Kingdom is played as its four countries (owner's request, 2026-12-04); ids are ISO 3166-2:GB codes.
    # "United Kingdom", "UK", "Britain", "Great Britain" are not answers: the game answers them with a hint (web/js/app.js).
    ("GB-ENG", "England", None, []), ("GB-SCT", "Scotland", None, []), ("GB-WLS", "Wales", None, []),
    ("GB-NIR", "Northern Ireland", None, ["N Ireland", "N. Ireland"]),
]
UN_MEMBER_COUNT_EXPECTED = 193  # UN membership; the list above omits Israel (owner's decision) -> 192 + 4 = 196,
COUNTRIES_EXPECTED = 199          # and the United Kingdom is played as England, Scotland, Wales, Northern Ireland: 196 - 1 + 4
# Natural Earth admin-0 map units (GU_A3) -> world feature id. Drawn instead of the single United Kingdom shape (ADM0_A3 GBR);
# the four shapes partition the GBR shape exactly (same coast vertices, shared internal borders). The Isle of Man and the
# Channel Islands are Crown Dependencies, not part of the UK: they stay non-required context as before.
UK_SPLIT = {"ENG": "GB-ENG", "SCT": "GB-SCT", "WLS": "GB-WLS", "NIR": "GB-NIR"}
UK_OLD_ID = "GB"   # the old id in players' saves: migrated to the four ids (web/js/app.js, sanitize)

US_STATES = [
    ("AL", "Alabama"), ("AK", "Alaska"), ("AZ", "Arizona"), ("AR", "Arkansas"), ("CA", "California"),
    ("CO", "Colorado"), ("CT", "Connecticut"), ("DE", "Delaware"), ("FL", "Florida"), ("GA", "Georgia"),
    ("HI", "Hawaii"), ("ID", "Idaho"), ("IL", "Illinois"), ("IN", "Indiana"), ("IA", "Iowa"),
    ("KS", "Kansas"), ("KY", "Kentucky"), ("LA", "Louisiana"), ("ME", "Maine"), ("MD", "Maryland"),
    ("MA", "Massachusetts"), ("MI", "Michigan"), ("MN", "Minnesota"), ("MS", "Mississippi"), ("MO", "Missouri"),
    ("MT", "Montana"), ("NE", "Nebraska"), ("NV", "Nevada"), ("NH", "New Hampshire"), ("NJ", "New Jersey"),
    ("NM", "New Mexico"), ("NY", "New York"), ("NC", "North Carolina"), ("ND", "North Dakota"), ("OH", "Ohio"),
    ("OK", "Oklahoma"), ("OR", "Oregon"), ("PA", "Pennsylvania"), ("RI", "Rhode Island"), ("SC", "South Carolina"),
    ("SD", "South Dakota"), ("TN", "Tennessee"), ("TX", "Texas"), ("UT", "Utah"), ("VT", "Vermont"),
    ("VA", "Virginia"), ("WA", "Washington"), ("WV", "West Virginia"), ("WI", "Wisconsin"), ("WY", "Wyoming"),
]
US_WIKI = {"GA": "Georgia (U.S. state)", "WA": "Washington (state)", "NY": "New York (state)"}
# Accepted alternates for states (by postal code)
US_ALTS = {"WA": ["Washington State"], "NY": ["New York State"]}

# (county name, FIPS, county seat) - seats are used only as landmark checks
NY_COUNTIES = [
    ("Albany", "36001", "Albany"), ("Allegany", "36003", "Belmont"), ("Bronx", "36005", "Bronx"),
    ("Broome", "36007", "Binghamton"), ("Cattaraugus", "36009", "Little Valley"), ("Cayuga", "36011", "Auburn"),
    ("Chautauqua", "36013", "Mayville"), ("Chemung", "36015", "Elmira"), ("Chenango", "36017", "Norwich"),
    ("Clinton", "36019", "Plattsburgh"), ("Columbia", "36021", "Hudson"), ("Cortland", "36023", "Cortland"),
    ("Delaware", "36025", "Delhi"), ("Dutchess", "36027", "Poughkeepsie"), ("Erie", "36029", "Buffalo"),
    ("Essex", "36031", "Elizabethtown"), ("Franklin", "36033", "Malone"), ("Fulton", "36035", "Johnstown"),
    ("Genesee", "36037", "Batavia"), ("Greene", "36039", "Catskill"), ("Hamilton", "36041", "Lake Pleasant"),
    ("Herkimer", "36043", "Herkimer"), ("Jefferson", "36045", "Watertown"), ("Kings", "36047", "Brooklyn"),
    ("Lewis", "36049", "Lowville"), ("Livingston", "36051", "Geneseo"), ("Madison", "36053", "Wampsville"),
    ("Monroe", "36055", "Rochester"), ("Montgomery", "36057", "Fonda"), ("Nassau", "36059", "Mineola"),
    ("New York", "36061", "Manhattan"), ("Niagara", "36063", "Lockport"), ("Oneida", "36065", "Utica"),
    ("Onondaga", "36067", "Syracuse"), ("Ontario", "36069", "Canandaigua"), ("Orange", "36071", "Goshen"),
    ("Orleans", "36073", "Albion"), ("Oswego", "36075", "Oswego"), ("Otsego", "36077", "Cooperstown"),
    ("Putnam", "36079", "Carmel"), ("Queens", "36081", "Queens"), ("Rensselaer", "36083", "Troy"),
    ("Richmond", "36085", "Staten Island"), ("Rockland", "36087", "New City"), ("St. Lawrence", "36089", "Canton"),
    ("Saratoga", "36091", "Ballston Spa"), ("Schenectady", "36093", "Schenectady"), ("Schoharie", "36095", "Schoharie"),
    ("Schuyler", "36097", "Watkins Glen"), ("Seneca", "36099", "Waterloo"), ("Steuben", "36101", "Bath"),
    ("Suffolk", "36103", "Riverhead"), ("Sullivan", "36105", "Monticello"), ("Tioga", "36107", "Owego"),
    ("Tompkins", "36109", "Ithaca"), ("Ulster", "36111", "Kingston"), ("Warren", "36113", "Queensbury"),
    ("Washington", "36115", "Fort Edward"), ("Wayne", "36117", "Lyons"), ("Westchester", "36119", "White Plains"),
    ("Wyoming", "36121", "Warsaw"), ("Yates", "36123", "Penn Yan"),
]
NY_COUNTY_ALIASES = {"Kings": ["Brooklyn"], "New York": ["Manhattan"], "Richmond": ["Staten Island"],
                     "Bronx": ["The Bronx"], "St. Lawrence": ["Saint Lawrence"]}
NY_COUNTY_WIKI = {"Bronx": "The Bronx", "Kings": "Brooklyn", "New York": "Manhattan", "Queens": "Queens",
                  "Richmond": "Staten Island"}

PH_PROVINCES = [
    # Luzon (38)
    "Abra", "Albay", "Apayao", "Aurora", "Bataan", "Batanes", "Batangas", "Benguet", "Bulacan", "Cagayan",
    "Camarines Norte", "Camarines Sur", "Catanduanes", "Cavite", "Ifugao", "Ilocos Norte", "Ilocos Sur",
    "Isabela", "Kalinga", "La Union", "Laguna", "Marinduque", "Masbate", "Mountain Province", "Nueva Ecija",
    "Nueva Vizcaya", "Occidental Mindoro", "Oriental Mindoro", "Palawan", "Pampanga", "Pangasinan", "Quezon",
    "Quirino", "Rizal", "Romblon", "Sorsogon", "Tarlac", "Zambales",
    # Visayas (16)
    "Aklan", "Antique", "Biliran", "Bohol", "Capiz", "Cebu", "Eastern Samar", "Guimaras", "Iloilo", "Leyte",
    "Negros Occidental", "Negros Oriental", "Northern Samar", "Samar", "Siquijor", "Southern Leyte",
    # Mindanao (28)
    "Agusan del Norte", "Agusan del Sur", "Basilan", "Bukidnon", "Camiguin", "Cotabato", "Davao de Oro",
    "Davao del Norte", "Davao del Sur", "Davao Occidental", "Davao Oriental", "Dinagat Islands",
    "Lanao del Norte", "Lanao del Sur", "Maguindanao del Norte", "Maguindanao del Sur", "Misamis Occidental",
    "Misamis Oriental", "Sarangani", "South Cotabato", "Sultan Kudarat", "Sulu", "Surigao del Norte",
    "Surigao del Sur", "Tawi-Tawi", "Zamboanga del Norte", "Zamboanga del Sur", "Zamboanga Sibugay",
]
PH_PROVINCES_EXPECTED = 82
PH_PROVINCE_ALIASES = {"Cotabato": ["North Cotabato"], "Davao de Oro": ["Compostela Valley"],
                       "Mountain Province": ["Mt. Province", "Mt Province"],
                       "Samar": ["Western Samar"], "Metro Manila": ["NCR", "National Capital Region", "Manila"]}
# Wikipedia titles that differ from "<name>" (ambiguous province names)
PH_PROVINCE_WIKI = {
    "Abra": "Abra (province)", "Aurora": "Aurora (province)", "Antique": "Antique (province)",
    "Isabela": "Isabela (province)", "Laguna": "Laguna (province)", "Rizal": "Rizal (province)",
    "Quezon": "Quezon", "Samar": "Samar (province)", "Leyte": "Leyte (province)", "Cebu": "Cebu",
    "Bohol": "Bohol", "Masbate": "Masbate", "Cotabato": "Cotabato", "Sulu": "Sulu", "Tarlac": "Tarlac",
    "Biliran": "Biliran", "Siquijor": "Siquijor", "Camiguin": "Camiguin", "Basilan": "Basilan",
    "Batanes": "Batanes", "Palawan": "Palawan", "Iloilo": "Iloilo", "Capiz": "Capiz", "Cavite": "Cavite",
    "Kalinga": "Kalinga (province)", "Benguet": "Benguet", "Bataan": "Bataan", "Pampanga": "Pampanga",
    "Metro Manila": "Metro Manila",
}

METRO_MANILA = [
    # (game name, PSGC adm3_en name, Wikipedia title)
    ("Caloocan", "City of Caloocan", "Caloocan"), ("Las Piñas", "City of Las Piñas", "Las Piñas"),
    ("Makati", "City of Makati", "Makati"), ("Malabon", "City of Malabon", "Malabon"),
    ("Mandaluyong", "City of Mandaluyong", "Mandaluyong"), ("Manila", "City of Manila", "Manila"),
    ("Marikina", "City of Marikina", "Marikina"), ("Muntinlupa", "City of Muntinlupa", "Muntinlupa"),
    ("Navotas", "City of Navotas", "Navotas"), ("Parañaque", "City of Parañaque", "Parañaque"),
    ("Pasay", "Pasay City", "Pasay"), ("Pasig", "City of Pasig", "Pasig"), ("Pateros", "Pateros", "Pateros"),
    ("Quezon City", "Quezon City", "Quezon City"), ("San Juan", "City of San Juan", "San Juan, Metro Manila"),
    ("Taguig", "City of Taguig", "Taguig"), ("Valenzuela", "City of Valenzuela", "Valenzuela, Metro Manila"),
]
METRO_MANILA_EXPECTED = 17

METRO_MANILA_ALTS = {"Quezon City": ["QC"]}

# The 33 largest islands of the Philippines by area: ranks 1-33 of the area table in Wikipedia's
# "List of islands of the Philippines" (checked 2026-12-03). Rank 33 is Camiguin (the Mindanao
# island province, 255 km2), not Camiguin Norte (rank 39). Bantayan and Lubang (about 116 and
# 125 km2) are not in the top 33 and were removed; Dumaran, Balabac and Sibutu were added.
# (rank, island, interior reference point lon/lat, Wikipedia title, accepted alternates)
PH_ISLANDS_RANKED = [
    (1, "Luzon", (121.0, 15.6), "Luzon", []), (2, "Mindanao", (124.9, 7.9), "Mindanao", []),
    (3, "Samar", (125.0, 11.8), "Samar", []), (4, "Negros", (123.0, 10.2), "Negros", []),
    (5, "Palawan", (118.6, 9.6), "Palawan (island)", []), (6, "Panay", (122.5, 11.1), "Panay", []),
    (7, "Mindoro", (121.0, 12.9), "Mindoro", []), (8, "Leyte", (124.8, 10.9), "Leyte", []),
    (9, "Cebu", (123.85, 10.4), "Cebu", []), (10, "Bohol", (124.2, 9.85), "Bohol", []),
    (11, "Masbate", (123.35, 12.3), "Masbate Island", []), (12, "Catanduanes", (124.25, 13.75), "Catanduanes", []),
    (13, "Basilan", (122.0, 6.55), "Basilan", []), (14, "Marinduque", (121.95, 13.4), "Marinduque", []),
    (15, "Busuanga", (120.1, 12.1), "Busuanga Island", []), (16, "Jolo", (121.05, 5.98), "Jolo", []),
    (17, "Tablas", (122.05, 12.4), "Tablas Island", []), (18, "Dinagat", (125.6, 10.15), "Dinagat Island", []),
    (19, "Polillo", (121.95, 14.78), "Polillo Island", []), (20, "Guimaras", (122.6, 10.6), "Guimaras", []),
    (21, "Tawi-Tawi", (120.0, 5.2), "Tawi-Tawi Island", ["Tawitawi"]), (22, "Biliran", (124.48, 11.58), "Biliran", []),
    (23, "Sibuyan", (122.56, 12.4), "Sibuyan Island", []), (24, "Siargao", (126.05, 9.85), "Siargao", []),
    (25, "Burias", (123.11, 12.98), "Burias (island)", []), (26, "Culion", (120.02, 11.85), "Culion", []),
    (27, "Siquijor", (123.55, 9.2), "Siquijor", []), (28, "Ticao", (123.7, 12.55), "Ticao Island", []),
    (29, "Dumaran", (119.85, 10.53), "Dumaran Island", []), (30, "Balabac", (117.05, 7.95), "Balabac Island", []),
    (31, "Samal", (125.73, 7.1), "Samal, Davao del Norte", ["Island Garden City of Samal", "Samal Island", "IGACOS"]),
    (32, "Sibutu", (119.486, 4.779), "Sibutu", []),
    (33, "Camiguin", (124.72, 9.17), "Camiguin", []),
]
PH_ISLANDS = [(n, xy, w) for _, n, xy, w, _ in PH_ISLANDS_RANKED]
PH_ISLANDS_EXPECTED = 33
# Smaller islands that must stay separate from the big island next to them (verification only)
PH_ISLAND_SEPARATION = [
    ("Mactan", (123.98, 10.30), "Cebu"), ("Panaon", (125.20, 10.05), "Leyte"),
    ("Bucas Grande", (125.95, 9.62), "Siargao"), ("Panglao", (123.80, 9.58), "Bohol"),
    ("Daram", (124.78, 11.63), "Samar"), ("Talim", (121.24, 14.34), "Luzon"),
]

# ------------------------------------------------------------------ US state capitals (level 'usc')
# (state postal code, capital, exact en.wikipedia title, accepted alternates)
US_CAPITALS = [
    ("AL", "Montgomery", "Montgomery, Alabama", []), ("AK", "Juneau", "Juneau, Alaska", []),
    ("AZ", "Phoenix", "Phoenix, Arizona", []), ("AR", "Little Rock", "Little Rock, Arkansas", []),
    ("CA", "Sacramento", "Sacramento, California", []), ("CO", "Denver", "Denver", []),
    ("CT", "Hartford", "Hartford, Connecticut", []), ("DE", "Dover", "Dover, Delaware", []),
    ("FL", "Tallahassee", "Tallahassee, Florida", []), ("GA", "Atlanta", "Atlanta", []),
    ("HI", "Honolulu", "Honolulu", []), ("ID", "Boise", "Boise, Idaho", []),
    ("IL", "Springfield", "Springfield, Illinois", []), ("IN", "Indianapolis", "Indianapolis", ["Indy"]),
    ("IA", "Des Moines", "Des Moines, Iowa", []), ("KS", "Topeka", "Topeka, Kansas", []),
    ("KY", "Frankfort", "Frankfort, Kentucky", []), ("LA", "Baton Rouge", "Baton Rouge, Louisiana", []),
    ("ME", "Augusta", "Augusta, Maine", []), ("MD", "Annapolis", "Annapolis, Maryland", []),
    ("MA", "Boston", "Boston", []), ("MI", "Lansing", "Lansing, Michigan", []),
    ("MN", "Saint Paul", "Saint Paul, Minnesota", ["St. Paul", "St Paul"]),
    ("MS", "Jackson", "Jackson, Mississippi", []), ("MO", "Jefferson City", "Jefferson City, Missouri", []),
    ("MT", "Helena", "Helena, Montana", []), ("NE", "Lincoln", "Lincoln, Nebraska", []),
    ("NV", "Carson City", "Carson City, Nevada", []), ("NH", "Concord", "Concord, New Hampshire", []),
    ("NJ", "Trenton", "Trenton, New Jersey", []), ("NM", "Santa Fe", "Santa Fe, New Mexico", ["Santa Fé"]),
    ("NY", "Albany", "Albany, New York", []), ("NC", "Raleigh", "Raleigh, North Carolina", []),
    ("ND", "Bismarck", "Bismarck, North Dakota", []), ("OH", "Columbus", "Columbus, Ohio", []),
    ("OK", "Oklahoma City", "Oklahoma City", ["OKC"]), ("OR", "Salem", "Salem, Oregon", []),
    ("PA", "Harrisburg", "Harrisburg, Pennsylvania", []), ("RI", "Providence", "Providence, Rhode Island", []),
    ("SC", "Columbia", "Columbia, South Carolina", []), ("SD", "Pierre", "Pierre, South Dakota", []),
    ("TN", "Nashville", "Nashville, Tennessee", []), ("TX", "Austin", "Austin, Texas", []),
    ("UT", "Salt Lake City", "Salt Lake City", ["SLC", "Salt Lake"]), ("VT", "Montpelier", "Montpelier, Vermont", []),
    ("VA", "Richmond", "Richmond, Virginia", []), ("WA", "Olympia", "Olympia, Washington", []),
    ("WV", "Charleston", "Charleston, West Virginia", []), ("WI", "Madison", "Madison, Wisconsin", []),
    ("WY", "Cheyenne", "Cheyenne, Wyoming", []),
]
US_CAPITALS_EXPECTED = 50

# ------------------------------------------------------------------ NYC neighbourhood (NTA) aliases
# Common names and abbreviations a New Yorker would type. The game already accepts each
# hyphen-separated piece of an NTA name; these are the extra forms. "Heights" -> "Hts" forms are
# added automatically by the build.
NTA_ALIASES = {
    "BK0301": ["Bed-Stuy", "Bed Stuy", "Bedford-Stuyvesant"], "BK0302": ["Bed-Stuy", "Bed Stuy", "Bedford-Stuyvesant"],
    "BK0401": ["Bushwick"], "BK0402": ["Bushwick"],
    "BK0902": ["PLG", "Prospect-Lefferts Gardens", "Prospect Lefferts"],
    "BK0504": ["Starrett City"],
    "MN0101": ["FiDi", "Financial District", "Battery Park City"],
    "MN0102": ["TriBeCa"],
    "MN0201": ["SoHo", "Little Italy", "Hudson Square"],
    "MN0303": ["East Village", "Alphabet City"],
    "MN0402": ["Hell's Kitchen", "Hells Kitchen", "Clinton"],
    "MN0502": ["Midtown", "Times Square"],
    "MN0601": ["Stuy Town", "StuyTown", "Stuyvesant Town", "Peter Cooper Village"],
    "MN0604": ["Turtle Bay", "East Midtown", "Midtown East"],
    "MN0701": ["UWS", "Upper West Side", "Lincoln Square"], "MN0702": ["UWS", "Upper West Side"],
    "MN0703": ["UWS", "Upper West Side", "Manhattan Valley"],
    "MN0801": ["UES", "Upper East Side", "Lenox Hill", "Roosevelt Island"], "MN0802": ["UES", "Upper East Side", "Carnegie Hill"],
    "MN0803": ["UES", "Upper East Side", "Yorkville"],
    "MN0902": ["West Harlem"], "MN0903": ["Sugar Hill"],
    "MN1001": ["Central Harlem", "Harlem"], "MN1002": ["Central Harlem", "Harlem"],
    "MN1101": ["Spanish Harlem", "El Barrio", "East Harlem"], "MN1102": ["Spanish Harlem", "El Barrio", "East Harlem"],
    "MN1201": ["Washington Heights", "WaHi"], "MN1202": ["Washington Heights", "WaHi"],
    "QN0201": ["LIC", "Long Island City", "Hunters Point"],
    "QN0301": ["Jackson Hts", "Jackson Heights"],
    "QN1401": ["Far Rockaway", "Rockaway", "Rockaways", "The Rockaways"],
    "QN1402": ["Rockaway", "Rockaways", "The Rockaways", "Rockaway Beach"],
    "QN1403": ["Rockaway", "Rockaways", "The Rockaways", "Breezy Point"],
    "BX1003": ["City Island", "Pelham Bay"],
    "BX1004": ["Co-op City", "Coop City"],
    "BX0802": ["Marble Hill", "Kingsbridge"],
}

# ------------------------------------------------------------------ disputed areas (world level)
# Owner decision (2026-12-03): borders follow the UN view, using Natural Earth 10m v5.2 shapes
# (data/raw/naturalearth/ne_10m_admin_0_countries.geojson and ne_10m_admin_0_disputed_areas.geojson).
#   * Crimea (incl. Sevastopol)            -> Ukraine     (UNGA resolution 68/262)
#   * Western Sahara                       -> its own NON-required context region "Western Sahara"
#                                             (UN non-self-governing territory). Morocco is clipped at
#                                             27.6667 N (27 deg 40 min N, the Morocco / Western Sahara line);
#                                             everything of Natural Earth's Morocco south of it joins Western Sahara.
#   * Northern Cyprus + UN buffer zone     -> Cyprus      (UNSC resolutions 541 and 550)
#   * Somaliland                           -> Somalia
#   * Aland Islands                        -> Finland
#   * Hong Kong, Macau                     -> China (Taiwan stays a separate required region)
#   * Golan Heights, Shebaa Farms          -> Syria       (UNSC 497; UN 2000 finding that Shebaa Farms is Syrian)
#   * Guantanamo Bay naval base            -> Cuba        (leased territory)
#   * Baikonur Cosmodrome                  -> Kazakhstan  (leased territory)
#   * Israel                               -> drawn as part of Palestine; no Israel on the map (owner decision D1)
#   * Akrotiri, Dhekelia (UK sovereign base areas), Bir Tawil (claimed by nobody), Siachen Glacier,
#     Southern Patagonian Ice Field, Brazilian Island, Spratly Islands, Scarborough Reef, Serranilla
#     Bank, Bajo Nuevo Bank, and dependencies (Greenland, Puerto Rico, ...) -> labelled NON-required context.
# Left as Natural Earth draws them (de facto lines; no UN determination to follow): Kashmir (India /
# Pakistan / China lines), Aksai Chin, Arunachal Pradesh, Hala'ib Triangle (Egypt), Abyei (Sudan),
# Ilemi Triangle (Kenya), Kuril Islands (Russia), Transnistria (Moldova), Abkhazia and South Ossetia
# (Georgia), Donetsk/Luhansk (Ukraine), East Jerusalem (part of Palestine with the rest of Israel's area).
WORLD_MERGE = {  # Natural Earth ADM0_A3 -> required ISO code the shape belongs to
    "SOL": "SO", "CYN": "CY", "CNM": "CY", "ALD": "FI", "HKG": "CN", "MAC": "CN", "USG": "CU", "KAB": "KZ",
    "PSX": "PS",  # Natural Earth types Palestine "Indeterminate"; it is a required region
    "ISR": "PS",  # owner decision D1: no Israel; its whole area counts as Palestine
}
WORLD_TRANSFER = [  # (Natural Earth disputed-area BRK_NAME, taken from ADM0_A3, given to ISO)
    ("Crimea", "RUS", "UA"), ("Golan Heights", "ISR", "SY"), ("Shebaa Farms", "ISR", "SY"),
]
MOROCCO_SOUTH_LIMIT = 27.6667
# (lon, lat, expected feature id, description) - every policy case is point-tested by verify.py
WORLD_POLICY_POINTS = [
    (34.10, 44.95, "UA", "Simferopol (Crimea)"), (33.52, 44.60, "UA", "Sevastopol"), (36.47, 45.36, "UA", "Kerch"),
    (-13.20, 27.15, "ctx-EH", "Laayoune (Western Sahara)"), (-15.93, 23.70, "ctx-EH", "Dakhla (Western Sahara)"),
    (-11.66, 26.74, "ctx-EH", "Smara (Western Sahara)"), (-12.90, 27.60, "ctx-EH", "south of 27 deg 40 min N"),
    (-12.00, 27.75, "MA", "Tarfaya province, north of 27 deg 40 min N"), (-7.59, 33.57, "MA", "Casablanca"),
    (33.36, 35.19, "CY", "North Nicosia"), (33.94, 35.12, "CY", "Famagusta"), (33.32, 35.33, "CY", "Kyrenia"),
    (32.95, 34.60, "ctx-WSB", "Akrotiri base area"), (33.75, 34.99, "ctx-ESB", "Dhekelia base area"),
    (44.06, 9.56, "SO", "Hargeisa (Somaliland)"), (45.01, 10.43, "SO", "Berbera (Somaliland)"),
    (19.94, 60.10, "FI", "Mariehamn (Aland)"),
    (114.17, 22.32, "CN", "Kowloon (Hong Kong)"), (114.20, 22.25, "CN", "Hong Kong Island"),
    (113.55, 22.17, "CN", "Macau"), (121.56, 25.04, "TW", "Taipei"),
    (35.69, 32.99, "SY", "Katzrin (Golan Heights)"), (35.77, 33.27, "SY", "Majdal Shams (Golan Heights)"),
    (35.68, 33.29, "SY", "Shebaa Farms"), (34.78, 32.08, "PS", "Tel Aviv"), (35.22, 31.78, "PS", "Jerusalem"), (34.95, 29.56, "PS", "Eilat"), (35.00, 32.80, "PS", "Haifa"),
    (-75.15, 19.92, "CU", "Guantanamo Bay naval base"), (63.32, 45.62, "KZ", "Baikonur"),
    (33.75, 21.87, "ctx-BRT", "Bir Tawil"), (77.10, 35.40, "ctx-KAS", "Siachen Glacier"),
    (37.80, 48.00, "UA", "Donetsk"), (39.31, 48.57, "UA", "Luhansk"), (29.63, 46.84, "MD", "Tiraspol"),
    (41.02, 43.00, "GE", "Sukhumi"), (43.96, 42.23, "GE", "Tskhinvali"), (46.75, 39.82, "AZ", "Stepanakert"),
    (21.16, 42.66, "XK", "Pristina"), (20.46, 44.81, "RS", "Belgrade"),
    (34.45, 31.50, "PS", "Gaza"), (35.20, 31.90, "PS", "Ramallah (West Bank)"),
    (20.51, 54.71, "RU", "Kaliningrad"), (45.41, 39.21, "AZ", "Nakhchivan"), (12.19, -5.55, "AO", "Cabinda"),
    (56.25, 26.18, "OM", "Musandam"), (124.33, -9.25, "TL", "Oecusse"),
    # the United Kingdom as four countries: capitals, islands with the right country, Crown Dependencies left out
    (-0.13, 51.51, "GB-ENG", "London"), (-3.19, 55.95, "GB-SCT", "Edinburgh"), (-3.18, 51.48, "GB-WLS", "Cardiff"),
    (-5.93, 54.60, "GB-NIR", "Belfast"), (-1.145, 60.155, "GB-SCT", "Lerwick (Shetland)"), (-2.96, 58.98, "GB-SCT", "Kirkwall (Orkney)"),
    (-6.39, 58.21, "GB-SCT", "Stornoway (Lewis)"), (-4.31, 53.26, "GB-WLS", "Llangefni (Anglesey)"), (-1.29, 50.70, "GB-ENG", "Newport (Isle of Wight)"),
    (-2.99, 53.41, "GB-ENG", "Liverpool"), (-2.93, 54.89, "GB-ENG", "Carlisle"), (-2.72, 55.60, "GB-SCT", "Melrose (Borders)"),
    (-3.00, 53.05, "GB-WLS", "Wrexham"), (-2.71, 51.81, "GB-WLS", "Monmouth"), (-7.31, 55.00, "GB-NIR", "Derry"), (-7.30, 54.60, "GB-NIR", "Omagh"),
    (-7.73, 54.95, "IE", "Letterkenny (Donegal)"), (-6.40, 54.00, "IE", "Dundalk"), (-4.48, 54.15, "ctx-IM", "Douglas (Isle of Man, Crown Dependency)"),
    (-2.54, 49.455, "ctx-GG", "St Peter Port (Guernsey, Crown Dependency)"),
]

# ------------------------------------------------------------------ progress groups (`grp` field)
CONTINENTS = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"]
CONTINENT_OVERRIDE = {"VA": "Europe", "XK": "Europe", "PS": "Asia", "TW": "Asia"}
# U.S. Census Bureau regions
US_CENSUS_REGION = {}
for _r, _codes in {"Northeast": "CT ME MA NH RI VT NJ NY PA", "Midwest": "IL IN MI OH WI IA KS MN MO NE ND SD",
                   "South": "DE FL GA MD NC SC VA WV AL KY MS TN AR LA OK TX",
                   "West": "AZ CO ID MT NV NM UT WY AK CA HI OR WA"}.items():
    for _c in _codes.split():
        US_CENSUS_REGION[_c] = _r
# New York State Regional Economic Development Council regions
NY_REDC = {}
for _r, _names in {
        "Western NY": ["Allegany", "Cattaraugus", "Chautauqua", "Erie", "Niagara"],
        "Finger Lakes": ["Genesee", "Livingston", "Monroe", "Ontario", "Orleans", "Seneca", "Wayne", "Wyoming", "Yates"],
        "Southern Tier": ["Broome", "Chemung", "Chenango", "Delaware", "Schuyler", "Steuben", "Tioga", "Tompkins"],
        "Central NY": ["Cayuga", "Cortland", "Madison", "Onondaga", "Oswego"],
        "Mohawk Valley": ["Fulton", "Herkimer", "Montgomery", "Oneida", "Otsego", "Schoharie"],
        "North Country": ["Clinton", "Essex", "Franklin", "Hamilton", "Jefferson", "Lewis", "St. Lawrence"],
        "Capital Region": ["Albany", "Columbia", "Greene", "Rensselaer", "Saratoga", "Schenectady", "Warren", "Washington"],
        "Mid-Hudson": ["Dutchess", "Orange", "Putnam", "Rockland", "Sullivan", "Ulster", "Westchester"],
        "New York City": ["Bronx", "Kings", "New York", "Queens", "Richmond"],
        "Long Island": ["Nassau", "Suffolk"]}.items():
    for _n in _names:
        NY_REDC[_n] = _r
PH_GROUPS = ["Luzon", "Visayas", "Mindanao"]
PH_ISLAND_GROUP = {}
for _g, _names in {"Luzon": "Luzon Palawan Mindoro Masbate Catanduanes Marinduque Busuanga Polillo Tablas Sibuyan Burias Culion Ticao Dumaran Balabac",
                   "Visayas": "Samar Negros Panay Leyte Cebu Bohol Guimaras Biliran Siquijor",
                   "Mindanao": "Mindanao Basilan Jolo Dinagat Siargao Tawi-Tawi Samal Sibutu Camiguin"}.items():
    for _n in _names.split():
        PH_ISLAND_GROUP[_n] = _g
# PSGC region code -> island group
PH_REGION_GROUP = {100000000: "Luzon", 200000000: "Luzon", 300000000: "Luzon", 400000000: "Luzon", 500000000: "Luzon",
                   1300000000: "Luzon", 1400000000: "Luzon", 1700000000: "Luzon",
                   600000000: "Visayas", 700000000: "Visayas", 800000000: "Visayas", 1800000000: "Visayas",
                   900000000: "Mindanao", 1000000000: "Mindanao", 1100000000: "Mindanao", 1200000000: "Mindanao",
                   1600000000: "Mindanao", 1900000000: "Mindanao"}
# NCR district (PSGC provdist code of the source file) -> group name, with the expected members
# ---------------------------------------------------------------- Baguio (City of Baguio, PSGC 1430300000)
# 129 barangays in the PSGC (3Q 2026 boundary file, PSA 2024 census table). Keys are the PSGC names as
# spelled in the boundary file; a missing key means the game shows that name unchanged.
# value = (name shown in the game, accepted alternates, Wikipedia title or None)
# - "X, Lower" is the PSGC's index form; the game shows the everyday word order ("Lower X") and accepts both.
# - Alternates in the second column are the PSA's own bracketed names (2024 census table) and the
#   parts of hyphenated names, only where a part belongs to no other barangay.
# - Wikipedia titles only where an article exists (most barangays have none); for a title that is a
#   landmark inside the barangay the card says which article it quotes.
BAGUIO_CODE = 1430300000
BAGUIO_EXPECTED = 129
BAGUIO = {
    "A. Bonifacio-Caguioa-Rimando": ("A. Bonifacio-Caguioa-Rimando", ["ABCR", "Bonifacio-Caguioa-Rimando", "Caguioa-Rimando", "Caguioa", "Rimando"], None),
    "Abanao-Zandueta-Kayong-Chugum-Otek": ("Abanao-Zandueta-Kayong-Chugum-Otek", ["AZKCO", "Abanao", "Zandueta", "Kayong", "Chugum", "Otek"], None),
    "Alfonso Tabora": ("Alfonso Tabora", ["Tabora"], None),
    "Andres Bonifacio": ("Andres Bonifacio", ["Lower Bokawkan", "Bokawkan"], None),
    "Aurora Hill Proper": ("Aurora Hill Proper", ["Malvar-Sgt. Floresca", "Malvar", "Sgt. Floresca", "Sergeant Floresca"], None),
    "Aurora Hill, North Central": ("North Central Aurora Hill", ["Aurora Hill North Central"], None),
    "Aurora Hill, South Central": ("South Central Aurora Hill", ["Aurora Hill South Central"], None),
    "BGH Compound": ("BGH Compound", ["BGH", "Baguio General Hospital Compound"], None),
    "Bagong Lipunan": ("Bagong Lipunan", [], None),
    "Bal-Marcoville": ("Bal-Marcoville", ["Marcoville"], None),
    "Brookspoint": ("Brookspoint", ["Brooks Point"], None),
    "Country Club Village": ("Country Club Village", [], None),   # Camp John Hay spans about 14 barangays: its article is not about this one
    "Cabinet Hill-Teacher's Camp": ("Cabinet Hill-Teacher's Camp", ["Cabinet Hill", "Teacher's Camp", "Teachers Camp"], None),
    "Camp 7": ("Camp 7", ["Camp Seven"], None),
    "Camp 8": ("Camp 8", ["Camp Eight"], None),
    "DPS Area": ("DPS Area", ["DPS", "DPS Compound"], None),
    "Dagsian, Lower": ("Lower Dagsian", ["Dagsian Lower"], None),
    "Dagsian, Upper": ("Upper Dagsian", ["Dagsian Upper"], None),
    "Dominican Hill-Mirador": ("Dominican Hill-Mirador", ["Dominican Hill", "Mirador", "Mirador Hill", "Dominican-Mirador"], None),
    "Engineers' Hill": ("Engineers' Hill", ["Engineer's Hill"], None),
    "Ferdinand": ("Ferdinand", ["Happy Homes-Campo Sioco", "Campo Sioco"], None),
    "Fort del Pilar": ("Fort del Pilar", [], "Philippine Military Academy"),
    "General Emilio F. Aguinaldo": ("General Emilio F. Aguinaldo", ["Emilio Aguinaldo", "General Emilio Aguinaldo", "Gen. Emilio F. Aguinaldo", "General Aguinaldo", "Aguinaldo",
                                                                     "Lower Quirino-Magsaysay", "Quirino-Magsaysay Lower", "Lower QM"], None),
    "General Luna, Lower": ("Lower General Luna", ["General Luna Lower", "Lower Gen. Luna"], None),
    "General Luna, Upper": ("Upper General Luna", ["General Luna Upper", "Upper Gen. Luna"], None),
    "Happy Homes": ("Happy Homes", ["Happy Homes-Lucban"], None),
    "Harrison-Claudio Carantes": ("Harrison-Claudio Carantes", ["Harrison-Carantes", "Harrison", "Claudio Carantes", "Carantes"], None),
    "Honeymoon": ("Honeymoon", ["Honeymoon-Holy Ghost"], None),
    "Imelda R. Marcos": ("Imelda R. Marcos", ["Imelda Marcos", "La Salle"], None),
    "Kayang-Hilltop": ("Kayang-Hilltop", ["Hilltop"], None),
    "Legarda-Burnham-Kisad": ("Legarda-Burnham-Kisad", ["Legarda", "Burnham", "Kisad", "Burnham Park", "Burnham-Legarda", "Legarda-Burnham"], "Burnham Park (Baguio)"),
    "Lourdes Subdivision, Lower": ("Lower Lourdes Subdivision", ["Lourdes Subdivision Lower", "Lower Lourdes"], None),
    "Lourdes Subdivision, Proper": ("Lourdes Subdivision Proper", ["Lourdes Proper"], None),
    "Lourdes Subdivision Extension": ("Lourdes Subdivision Extension", ["Lourdes Extension"], None),
    "MRR-Queen Of Peace": ("MRR-Queen of Peace", ["Queen of Peace", "MRR"], None),
    "Magsaysay, Lower": ("Lower Magsaysay", ["Magsaysay Lower"], None),
    "Magsaysay, Upper": ("Upper Magsaysay", ["Magsaysay Upper"], None),
    "Malcolm Square-Perfecto": ("Malcolm Square-Perfecto", ["Malcolm Square", "Perfecto", "Jose Abad Santos", "Abad Santos"], None),
    "Manuel A. Roxas": ("Manuel A. Roxas", ["Manuel Roxas", "Roxas"], None),
    "Market Subdivision, Upper": ("Upper Market Subdivision", ["Market Subdivision Upper", "Market Subdivision"], None),
    "Middle Quezon Hill Subdivision": ("Middle Quezon Hill Subdivision", ["Middle Quezon Hill", "Quezon Hill Middle"], None),
    "Military Cut-off": ("Military Cut-off", ["Military Cut-off Road"], None),
    "Mines View Park": ("Mines View Park", ["Mines View"], "Mines View Park"),
    "Modern Site, East": ("East Modern Site", ["Modern Site East"], None),
    "Modern Site, West": ("West Modern Site", ["Modern Site West"], None),
    "Padre Burgos": ("Padre Burgos", ["P. Burgos"], None),
    "Padre Zamora": ("Padre Zamora", ["P. Zamora"], None),
    "Palma-Urbano": ("Palma-Urbano", ["Palma", "Urbano", "Cariño-Palma"], None),
    "Phil-Am": ("Phil-Am", ["Phil-Am Compound"], None),
    "Quezon Hill, Upper": ("Upper Quezon Hill", ["Quezon Hill Upper"], None),
    "Quirino Hill, East": ("East Quirino Hill", ["Quirino Hill East"], None),
    "Quirino Hill, Lower": ("Lower Quirino Hill", ["Quirino Hill Lower"], None),
    "Quirino Hill, Middle": ("Middle Quirino Hill", ["Quirino Hill Middle"], None),
    "Quirino Hill, West": ("West Quirino Hill", ["Quirino Hill West"], None),
    "Quirino-Magsaysay, Upper": ("Upper Quirino-Magsaysay", ["Quirino-Magsaysay Upper", "Upper QM"], None),
    "Rizal Monument Area": ("Rizal Monument Area", ["Rizal Monument"], None),
    "Rock Quarry, Lower": ("Lower Rock Quarry", ["Rock Quarry Lower"], None),
    "Rock Quarry, Middle": ("Middle Rock Quarry", ["Rock Quarry Middle"], None),
    "Rock Quarry, Upper": ("Upper Rock Quarry", ["Rock Quarry Upper"], None),
    "SLU-SVP Housing Village": ("SLU-SVP Housing Village", ["SLU-SVP", "SLU-SVP Housing"], None),
    "Saint Joseph Village": ("Saint Joseph Village", ["St. Joseph Village"], None),
    "Sanitary Camp, North": ("North Sanitary Camp", ["Sanitary Camp North"], None),
    "Sanitary Camp, South": ("South Sanitary Camp", ["Sanitary Camp South"], None),
    "Santa Escolastica": ("Santa Escolastica", ["Sta. Escolastica", "Santa Scholastica"], None),
    "Santo Rosario": ("Santo Rosario", ["Sto. Rosario"], None),
    "Santo Tomas Proper": ("Santo Tomas Proper", ["Sto. Tomas Proper"], None),
    "Santo Tomas School Area": ("Santo Tomas School Area", ["Sto. Tomas School Area"], None),
    "Session Road Area": ("Session Road Area", ["Session Road"], "Session Road"),
    "Slaughter House Area": ("Slaughter House Area", ["Slaughter House", "Santo Niño Slaughter", "Sto. Niño Slaughter", "Slaughter Compound"], None),
}
# A reading aid, not an official division (Baguio has none between city and barangay): where a barangay's
# label point lies from the centre of town. "Centre" is within BAGUIO_CENTRE_KM of the label point of
# Session Road Area; the rest are split by compass quarter (north = bearings 315-45 degrees, and so on).
BAGUIO_CENTRE_KM = 1.0
BAGUIO_GROUPS = ["Centre", "North", "East", "South", "West"]

MNL_DISTRICT = {1303900000: ("Capital District", {"Manila"}),
                1307400000: ("Eastern Manila District", {"Mandaluyong", "Marikina", "Pasig", "Quezon City", "San Juan"}),
                1307500000: ("Northern Manila District (CAMANAVA)", {"Caloocan", "Malabon", "Navotas", "Valenzuela"}),
                1307600000: ("Southern Manila District", {"Las Piñas", "Makati", "Muntinlupa", "Parañaque", "Pasay", "Pateros", "Taguig"})}
NYC_BOROUGHS = ["Manhattan", "Bronx", "Brooklyn", "Queens", "Staten Island"]
GROUPS_ALLOWED = {"world": set(CONTINENTS), "usa": {"Northeast", "Midwest", "South", "West"},
                  "usc": {"Northeast", "Midwest", "South", "West"}, "ny": set(NY_REDC.values()),
                  "nyc": set(NYC_BOROUGHS), "phi": set(PH_GROUPS), "php": set(PH_GROUPS),
                  "mnl": {v[0] for v in MNL_DISTRICT.values()}, "bag": set(BAGUIO_GROUPS)}
