"""Authoritative lists of the regions each game requires.

Each list is the reference the verification step checks the map data against.
Sources:
  countries  - UN member states (un.org/en/about-us/member-states, 193) minus Israel, plus
               Vatican City, Palestine, Taiwan and Kosovo (owner's decision D1, 2026-12-03).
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
    ("TD", "Chad", None, []), ("CL", "Chile", None, []), ("CN", "China", None, []),
    ("CO", "Colombia", None, []), ("KM", "Comoros", None, []),
    ("CG", "Republic of the Congo", "Republic of the Congo", ["Congo", "Congo-Brazzaville", "Congo Republic"]),
    ("CR", "Costa Rica", None, []), ("CI", "Côte d'Ivoire", "Ivory Coast", ["Ivory Coast", "Cote d'Ivoire"]),
    ("HR", "Croatia", None, []), ("CU", "Cuba", None, []), ("CY", "Cyprus", None, []),
    ("CZ", "Czechia", "Czech Republic", ["Czech Republic"]), ("KP", "North Korea", "North Korea", ["DPRK"]),
    ("CD", "Democratic Republic of the Congo", "Democratic Republic of the Congo", ["DR Congo", "DRC", "Congo-Kinshasa"]),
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
    ("IQ", "Iraq", None, []), ("IE", "Ireland", "Republic of Ireland", ["Republic of Ireland"]),
    ("IT", "Italy", None, []), ("JM", "Jamaica", None, []), ("JP", "Japan", None, []),
    ("JO", "Jordan", None, []), ("KZ", "Kazakhstan", None, []), ("KE", "Kenya", None, []),
    ("KI", "Kiribati", None, []), ("KW", "Kuwait", None, []), ("KG", "Kyrgyzstan", None, []),
    ("LA", "Laos", None, ["Lao"]), ("LV", "Latvia", None, []), ("LB", "Lebanon", None, []),
    ("LS", "Lesotho", None, []), ("LR", "Liberia", None, []), ("LY", "Libya", None, []),
    ("LI", "Liechtenstein", None, []), ("LT", "Lithuania", None, []), ("LU", "Luxembourg", None, []),
    ("MG", "Madagascar", None, []), ("MW", "Malawi", None, []), ("MY", "Malaysia", None, []),
    ("MV", "Maldives", None, []), ("ML", "Mali", None, []), ("MT", "Malta", None, []),
    ("MH", "Marshall Islands", None, []), ("MR", "Mauritania", None, []), ("MU", "Mauritius", None, []),
    ("MX", "Mexico", None, []), ("FM", "Micronesia", "Federated States of Micronesia", ["Federated States of Micronesia"]),
    ("MC", "Monaco", None, []), ("MN", "Mongolia", None, []), ("ME", "Montenegro", None, []),
    ("MA", "Morocco", None, []), ("MZ", "Mozambique", None, []), ("MM", "Myanmar", None, ["Burma"]),
    ("NA", "Namibia", None, []), ("NR", "Nauru", None, []), ("NP", "Nepal", None, []),
    ("NL", "Netherlands", None, ["Holland", "The Netherlands"]), ("NZ", "New Zealand", None, []), ("NI", "Nicaragua", None, []),
    ("NE", "Niger", None, []), ("NG", "Nigeria", None, []), ("MK", "North Macedonia", None, ["Macedonia"]),
    ("NO", "Norway", None, []), ("OM", "Oman", None, []), ("PK", "Pakistan", None, []),
    ("PW", "Palau", None, []), ("PA", "Panama", None, []), ("PG", "Papua New Guinea", None, ["PNG"]),
    ("PY", "Paraguay", None, []), ("PE", "Peru", None, []), ("PH", "Philippines", None, []),
    ("PL", "Poland", None, []), ("PT", "Portugal", None, []), ("QA", "Qatar", None, []),
    ("KR", "South Korea", "South Korea", ["Korea", "Republic of Korea"]), ("MD", "Moldova", None, []),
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
    ("GB", "United Kingdom", None, ["UK", "Britain", "Great Britain"]), ("TZ", "Tanzania", None, []),
    ("US", "United States", None, ["USA", "America", "United States of America", "US"]),
    ("UY", "Uruguay", None, []), ("UZ", "Uzbekistan", None, []), ("VU", "Vanuatu", None, []),
    ("VE", "Venezuela", None, []), ("VN", "Vietnam", None, ["Viet Nam"]), ("YE", "Yemen", None, []),
    ("ZM", "Zambia", None, []), ("ZW", "Zimbabwe", None, []),
    # Owner's additions beyond the UN list
    ("VA", "Vatican City", None, ["Vatican", "Holy See"]), ("PS", "Palestine", "State of Palestine", []),
    ("TW", "Taiwan", None, []), ("XK", "Kosovo", None, []),
]
UN_MEMBER_COUNT_EXPECTED = 193  # UN membership; the list above omits Israel (owner's decision) -> 192 + 4 = 196
COUNTRIES_EXPECTED = 196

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

# (island, interior reference point lon/lat, Wikipedia title)
PH_ISLANDS = [
    ("Luzon", (121.0, 15.6), "Luzon"), ("Mindanao", (124.9, 7.9), "Mindanao"), ("Samar", (125.0, 11.8), "Samar"),
    ("Negros", (123.0, 10.2), "Negros Island"), ("Palawan", (118.6, 9.6), "Palawan (island)"),
    ("Panay", (122.5, 11.1), "Panay"), ("Mindoro", (121.0, 12.9), "Mindoro"), ("Leyte", (124.8, 10.9), "Leyte (island)"),
    ("Cebu", (123.85, 10.4), "Cebu (island)"), ("Bohol", (124.2, 9.85), "Bohol (island)"),
    ("Masbate", (123.5, 12.2), "Masbate Island"), ("Catanduanes", (124.25, 13.75), "Catanduanes (island)"),
    ("Basilan", (122.0, 6.55), "Basilan (island)"), ("Marinduque", (121.95, 13.4), "Marinduque (island)"),
    ("Busuanga", (120.1, 12.1), "Busuanga Island"), ("Jolo", (121.05, 5.98), "Jolo (island)"),
    ("Dinagat", (125.6, 10.15), "Dinagat Island"), ("Polillo", (121.95, 14.78), "Polillo Island"),
    ("Tablas", (122.05, 12.4), "Tablas Island"), ("Siargao", (126.05, 9.85), "Siargao"),
    ("Sibuyan", (122.56, 12.4), "Sibuyan Island"), ("Burias", (123.11, 12.98), "Burias Island"),
    ("Tawi-Tawi", (120.0, 5.2), "Tawi-Tawi Island"), ("Siquijor", (123.55, 9.2), "Siquijor (island)"),
    ("Guimaras", (122.6, 10.6), "Guimaras Island"), ("Camiguin", (124.72, 9.17), "Camiguin"),
    ("Ticao", (123.7, 12.55), "Ticao Island"), ("Biliran", (124.48, 11.58), "Biliran Island"),
    ("Culion", (120.02, 11.85), "Culion Island"), ("Bantayan", (123.75, 11.18), "Bantayan Island"),
    ("Lubang", (120.12, 13.8), "Lubang Island"), ("Samal", (125.73, 7.1), "Samal Island"),
]

# Used only where two islands touch in the source data (Samar, Leyte and Biliran are bridged
# by narrow straits): each province's land is assigned to the island it lies on.
PH_PROVINCE_ISLAND = {"Samar": "Samar", "Northern Samar": "Samar", "Eastern Samar": "Samar",
                      "Leyte": "Leyte", "Southern Leyte": "Leyte", "Biliran": "Biliran"}
