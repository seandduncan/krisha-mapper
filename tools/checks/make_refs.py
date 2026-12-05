#!/usr/bin/env python3
"""Write the sourced reference files in tools/checks/data/ (run by hand when a source is refreshed; the checks
never run this). Each file carries a "source" header: publisher, URL, edition and the date it was read.

Where the official file is already vendored in data/raw/ (checksummed in data/raw/SOURCES.json or a PROVENANCE
file), the list is taken from it and was compared on 2026-12-05 with the publisher's live service; where the
publisher's site refuses automated reads (un.org, psa.gov.ph) the values were read from the cited page and are
typed in below. The game data is never read here: the references must not be derived from what they check.

    python3 tools/checks/make_refs.py
"""
import csv, json, os, struct, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
RAW = os.path.join(ROOT, "data", "raw")
OUT = os.path.join(HERE, "data")
READ = "2026-12-05"


def write(name, obj):
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, name + ".json"), "w", encoding="utf-8") as fh:
        json.dump(obj, fh, ensure_ascii=False, indent=1)
        fh.write("\n")
    print("wrote", name)


# ---------------------------------------------------------------- UN M49 (countries, regions)
# UNSD "Standard country or area codes for statistical use (M49)", overview table, English, read 2026-12-05.
# iso2|name|sub-region|intermediate region ("" where M49 has none). Listed in M49 order; the intermediate
# regions of Africa and the Americas are the M49 ones (the overview page groups the rows by them).
M49 = """DZ|Algeria|Northern Africa|
EG|Egypt|Northern Africa|
LY|Libya|Northern Africa|
MA|Morocco|Northern Africa|
SD|Sudan|Northern Africa|
TN|Tunisia|Northern Africa|
EH|Western Sahara|Northern Africa|
IO|British Indian Ocean Territory|Sub-Saharan Africa|Eastern Africa
BI|Burundi|Sub-Saharan Africa|Eastern Africa
KM|Comoros|Sub-Saharan Africa|Eastern Africa
DJ|Djibouti|Sub-Saharan Africa|Eastern Africa
ER|Eritrea|Sub-Saharan Africa|Eastern Africa
ET|Ethiopia|Sub-Saharan Africa|Eastern Africa
TF|French Southern Territories|Sub-Saharan Africa|Eastern Africa
KE|Kenya|Sub-Saharan Africa|Eastern Africa
MG|Madagascar|Sub-Saharan Africa|Eastern Africa
MW|Malawi|Sub-Saharan Africa|Eastern Africa
MU|Mauritius|Sub-Saharan Africa|Eastern Africa
YT|Mayotte|Sub-Saharan Africa|Eastern Africa
MZ|Mozambique|Sub-Saharan Africa|Eastern Africa
RE|Réunion|Sub-Saharan Africa|Eastern Africa
RW|Rwanda|Sub-Saharan Africa|Eastern Africa
SC|Seychelles|Sub-Saharan Africa|Eastern Africa
SO|Somalia|Sub-Saharan Africa|Eastern Africa
SS|South Sudan|Sub-Saharan Africa|Eastern Africa
UG|Uganda|Sub-Saharan Africa|Eastern Africa
TZ|United Republic of Tanzania|Sub-Saharan Africa|Eastern Africa
ZM|Zambia|Sub-Saharan Africa|Eastern Africa
ZW|Zimbabwe|Sub-Saharan Africa|Eastern Africa
AO|Angola|Sub-Saharan Africa|Middle Africa
CM|Cameroon|Sub-Saharan Africa|Middle Africa
CF|Central African Republic|Sub-Saharan Africa|Middle Africa
TD|Chad|Sub-Saharan Africa|Middle Africa
CG|Congo|Sub-Saharan Africa|Middle Africa
CD|Democratic Republic of the Congo|Sub-Saharan Africa|Middle Africa
GQ|Equatorial Guinea|Sub-Saharan Africa|Middle Africa
GA|Gabon|Sub-Saharan Africa|Middle Africa
ST|Sao Tome and Principe|Sub-Saharan Africa|Middle Africa
BW|Botswana|Sub-Saharan Africa|Southern Africa
SZ|Eswatini|Sub-Saharan Africa|Southern Africa
LS|Lesotho|Sub-Saharan Africa|Southern Africa
NA|Namibia|Sub-Saharan Africa|Southern Africa
ZA|South Africa|Sub-Saharan Africa|Southern Africa
BJ|Benin|Sub-Saharan Africa|Western Africa
BF|Burkina Faso|Sub-Saharan Africa|Western Africa
CV|Cabo Verde|Sub-Saharan Africa|Western Africa
CI|Côte d’Ivoire|Sub-Saharan Africa|Western Africa
GM|Gambia|Sub-Saharan Africa|Western Africa
GH|Ghana|Sub-Saharan Africa|Western Africa
GN|Guinea|Sub-Saharan Africa|Western Africa
GW|Guinea-Bissau|Sub-Saharan Africa|Western Africa
LR|Liberia|Sub-Saharan Africa|Western Africa
ML|Mali|Sub-Saharan Africa|Western Africa
MR|Mauritania|Sub-Saharan Africa|Western Africa
NE|Niger|Sub-Saharan Africa|Western Africa
NG|Nigeria|Sub-Saharan Africa|Western Africa
SH|Saint Helena|Sub-Saharan Africa|Western Africa
SN|Senegal|Sub-Saharan Africa|Western Africa
SL|Sierra Leone|Sub-Saharan Africa|Western Africa
TG|Togo|Sub-Saharan Africa|Western Africa
AI|Anguilla|Latin America and the Caribbean|Caribbean
AG|Antigua and Barbuda|Latin America and the Caribbean|Caribbean
AW|Aruba|Latin America and the Caribbean|Caribbean
BS|Bahamas|Latin America and the Caribbean|Caribbean
BB|Barbados|Latin America and the Caribbean|Caribbean
BQ|Bonaire, Sint Eustatius and Saba|Latin America and the Caribbean|Caribbean
VG|British Virgin Islands|Latin America and the Caribbean|Caribbean
KY|Cayman Islands|Latin America and the Caribbean|Caribbean
CU|Cuba|Latin America and the Caribbean|Caribbean
CW|Curaçao|Latin America and the Caribbean|Caribbean
DM|Dominica|Latin America and the Caribbean|Caribbean
DO|Dominican Republic|Latin America and the Caribbean|Caribbean
GD|Grenada|Latin America and the Caribbean|Caribbean
GP|Guadeloupe|Latin America and the Caribbean|Caribbean
HT|Haiti|Latin America and the Caribbean|Caribbean
JM|Jamaica|Latin America and the Caribbean|Caribbean
MQ|Martinique|Latin America and the Caribbean|Caribbean
MS|Montserrat|Latin America and the Caribbean|Caribbean
PR|Puerto Rico|Latin America and the Caribbean|Caribbean
BL|Saint Barthélemy|Latin America and the Caribbean|Caribbean
KN|Saint Kitts and Nevis|Latin America and the Caribbean|Caribbean
LC|Saint Lucia|Latin America and the Caribbean|Caribbean
MF|Saint Martin (French Part)|Latin America and the Caribbean|Caribbean
VC|Saint Vincent and the Grenadines|Latin America and the Caribbean|Caribbean
SX|Sint Maarten (Dutch part)|Latin America and the Caribbean|Caribbean
TT|Trinidad and Tobago|Latin America and the Caribbean|Caribbean
TC|Turks and Caicos Islands|Latin America and the Caribbean|Caribbean
VI|United States Virgin Islands|Latin America and the Caribbean|Caribbean
BZ|Belize|Latin America and the Caribbean|Central America
CR|Costa Rica|Latin America and the Caribbean|Central America
SV|El Salvador|Latin America and the Caribbean|Central America
GT|Guatemala|Latin America and the Caribbean|Central America
HN|Honduras|Latin America and the Caribbean|Central America
MX|Mexico|Latin America and the Caribbean|Central America
NI|Nicaragua|Latin America and the Caribbean|Central America
PA|Panama|Latin America and the Caribbean|Central America
AR|Argentina|Latin America and the Caribbean|South America
BO|Bolivia (Plurinational State of)|Latin America and the Caribbean|South America
BV|Bouvet Island|Latin America and the Caribbean|South America
BR|Brazil|Latin America and the Caribbean|South America
CL|Chile|Latin America and the Caribbean|South America
CO|Colombia|Latin America and the Caribbean|South America
EC|Ecuador|Latin America and the Caribbean|South America
FK|Falkland Islands (Malvinas)|Latin America and the Caribbean|South America
GF|French Guiana|Latin America and the Caribbean|South America
GY|Guyana|Latin America and the Caribbean|South America
PY|Paraguay|Latin America and the Caribbean|South America
PE|Peru|Latin America and the Caribbean|South America
GS|South Georgia and the South Sandwich Islands|Latin America and the Caribbean|South America
SR|Suriname|Latin America and the Caribbean|South America
UY|Uruguay|Latin America and the Caribbean|South America
VE|Venezuela (Bolivarian Republic of)|Latin America and the Caribbean|South America
BM|Bermuda|Northern America|
CA|Canada|Northern America|
GL|Greenland|Northern America|
PM|Saint Pierre and Miquelon|Northern America|
US|United States of America|Northern America|
AQ|Antarctica||
KZ|Kazakhstan|Central Asia|
KG|Kyrgyzstan|Central Asia|
TJ|Tajikistan|Central Asia|
TM|Turkmenistan|Central Asia|
UZ|Uzbekistan|Central Asia|
CN|China|Eastern Asia|
HK|China, Hong Kong Special Administrative Region|Eastern Asia|
MO|China, Macao Special Administrative Region|Eastern Asia|
KP|Democratic People's Republic of Korea|Eastern Asia|
JP|Japan|Eastern Asia|
MN|Mongolia|Eastern Asia|
KR|Republic of Korea|Eastern Asia|
BN|Brunei Darussalam|South-eastern Asia|
KH|Cambodia|South-eastern Asia|
ID|Indonesia|South-eastern Asia|
LA|Lao People's Democratic Republic|South-eastern Asia|
MY|Malaysia|South-eastern Asia|
MM|Myanmar|South-eastern Asia|
PH|Philippines|South-eastern Asia|
SG|Singapore|South-eastern Asia|
TH|Thailand|South-eastern Asia|
TL|Timor-Leste|South-eastern Asia|
VN|Viet Nam|South-eastern Asia|
AF|Afghanistan|Southern Asia|
BD|Bangladesh|Southern Asia|
BT|Bhutan|Southern Asia|
IN|India|Southern Asia|
IR|Iran (Islamic Republic of)|Southern Asia|
MV|Maldives|Southern Asia|
NP|Nepal|Southern Asia|
PK|Pakistan|Southern Asia|
LK|Sri Lanka|Southern Asia|
AM|Armenia|Western Asia|
AZ|Azerbaijan|Western Asia|
BH|Bahrain|Western Asia|
CY|Cyprus|Western Asia|
GE|Georgia|Western Asia|
IQ|Iraq|Western Asia|
IL|Israel|Western Asia|
JO|Jordan|Western Asia|
KW|Kuwait|Western Asia|
LB|Lebanon|Western Asia|
OM|Oman|Western Asia|
QA|Qatar|Western Asia|
SA|Saudi Arabia|Western Asia|
PS|State of Palestine|Western Asia|
SY|Syrian Arab Republic|Western Asia|
TR|Türkiye|Western Asia|
AE|United Arab Emirates|Western Asia|
YE|Yemen|Western Asia|
BY|Belarus|Eastern Europe|
BG|Bulgaria|Eastern Europe|
CZ|Czechia|Eastern Europe|
HU|Hungary|Eastern Europe|
PL|Poland|Eastern Europe|
MD|Republic of Moldova|Eastern Europe|
RO|Romania|Eastern Europe|
RU|Russian Federation|Eastern Europe|
SK|Slovakia|Eastern Europe|
UA|Ukraine|Eastern Europe|
AX|Åland Islands|Northern Europe|
DK|Denmark|Northern Europe|
EE|Estonia|Northern Europe|
FO|Faroe Islands|Northern Europe|
FI|Finland|Northern Europe|
GG|Guernsey|Northern Europe|
IS|Iceland|Northern Europe|
IE|Ireland|Northern Europe|
IM|Isle of Man|Northern Europe|
JE|Jersey|Northern Europe|
LV|Latvia|Northern Europe|
LT|Lithuania|Northern Europe|
NO|Norway|Northern Europe|
SJ|Svalbard and Jan Mayen Islands|Northern Europe|
SE|Sweden|Northern Europe|
GB|United Kingdom of Great Britain and Northern Ireland|Northern Europe|
AL|Albania|Southern Europe|
AD|Andorra|Southern Europe|
BA|Bosnia and Herzegovina|Southern Europe|
HR|Croatia|Southern Europe|
GI|Gibraltar|Southern Europe|
GR|Greece|Southern Europe|
VA|Holy See|Southern Europe|
IT|Italy|Southern Europe|
MT|Malta|Southern Europe|
ME|Montenegro|Southern Europe|
MK|North Macedonia|Southern Europe|
PT|Portugal|Southern Europe|
SM|San Marino|Southern Europe|
RS|Serbia|Southern Europe|
SI|Slovenia|Southern Europe|
ES|Spain|Southern Europe|
AT|Austria|Western Europe|
BE|Belgium|Western Europe|
FR|France|Western Europe|
DE|Germany|Western Europe|
LI|Liechtenstein|Western Europe|
LU|Luxembourg|Western Europe|
MC|Monaco|Western Europe|
NL|Netherlands (Kingdom of the)|Western Europe|
CH|Switzerland|Western Europe|
AU|Australia|Australia and New Zealand|
CX|Christmas Island|Australia and New Zealand|
CC|Cocos (Keeling) Islands|Australia and New Zealand|
HM|Heard Island and McDonald Islands|Australia and New Zealand|
NZ|New Zealand|Australia and New Zealand|
NF|Norfolk Island|Australia and New Zealand|
FJ|Fiji|Melanesia|
NC|New Caledonia|Melanesia|
PG|Papua New Guinea|Melanesia|
SB|Solomon Islands|Melanesia|
VU|Vanuatu|Melanesia|
GU|Guam|Micronesia|
KI|Kiribati|Micronesia|
MH|Marshall Islands|Micronesia|
FM|Micronesia (Federated States of)|Micronesia|
NR|Nauru|Micronesia|
MP|Northern Mariana Islands|Micronesia|
PW|Palau|Micronesia|
UM|United States Minor Outlying Islands|Micronesia|
AS|American Samoa|Polynesia|
CK|Cook Islands|Polynesia|
PF|French Polynesia|Polynesia|
NU|Niue|Polynesia|
PN|Pitcairn|Polynesia|
WS|Samoa|Polynesia|
TK|Tokelau|Polynesia|
TO|Tonga|Polynesia|
TV|Tuvalu|Polynesia|
WF|Wallis and Futuna Islands|Polynesia|"""

# The 193 UN member states. Every M49 entry that is a member: all of M49's sovereign states except the two
# observer states (Holy See, State of Palestine). Source of membership: UN, "Member States"
# (https://www.un.org/en/about-us/member-states; 193 members, latest admission South Sudan 2011-07-14).
UN_MEMBERS = """AF AL DZ AD AO AG AR AM AU AT AZ BS BH BD BB BY BE BZ BJ BT BO BA BW BR BN BG BF BI CV KH CM CA CF TD CL CN CO KM
CG CR CI HR CU CY CZ KP CD DK DJ DM DO EC EG SV GQ ER EE SZ ET FJ FI FR GA GM GE DE GH GR GD GT GN GW GY HT HN HU IS IN
ID IR IQ IE IL IT JM JP JO KZ KE KI KW KG LA LV LB LS LR LY LI LT LU MG MW MY MV ML MT MH MR MU MX FM MC MN ME MA MZ MM
NA NR NP NL NZ NI NE NG MK NO OM PK PW PA PG PY PE PH PL PT QA KR MD RO RU RW KN LC VC WS SM ST SA SN RS SC SL SG SK SI
SB SO ZA SS ES LK SD SR SE CH SY TJ TH TL TG TO TT TN TR TM TV UG UA AE GB TZ US UY UZ VU VE VN YE ZM ZW""".split()


def m49():
    rows = [dict(zip(("iso2", "name", "sub", "inter"), l.split("|"))) for l in M49.splitlines()]
    assert len(rows) == 248, len(rows)
    write("un_m49", {
        "source": {"publisher": "United Nations Statistics Division", "title": "Standard country or area codes for statistical use (M49), overview",
                   "url": "https://unstats.un.org/unsd/methodology/m49/overview/", "read": READ},
        "note": "region shown on a world fact card = intermediate region where M49 has one (Africa, the Americas), else sub-region",
        "rows": rows})
    assert len(UN_MEMBERS) == 193 and len(set(UN_MEMBERS)) == 193
    names = {r["iso2"]: r["name"] for r in rows}
    assert all(i in names for i in UN_MEMBERS)
    write("world_countries", {
        "source": {"publisher": "United Nations", "title": "Member States (193)", "url": "https://www.un.org/en/about-us/member-states",
                   "read": READ, "names": "UN M49 English short names (un_m49.json)",
                   "cross_check": "en.wikipedia.org/wiki/Member_states_of_the_United_Nations (193; un.org refuses automated reads)"},
        "un_members": [{"iso2": i, "name": names[i]} for i in UN_MEMBERS],
        # Owner decisions (README 'Games', STATUS.md, pipeline/canonical.py): never changed by a check
        "owner_decisions": {
            "remove": {"IL": "no Israel: its area is drawn and counted as Palestine (D1, 2026-12-03)",
                       "GB": "the United Kingdom is played as its four countries (2026-12-04)"},
            "add": {"VA": "Vatican City (UN observer state, M49 'Holy See')", "PS": "Palestine (UN observer state)",
                    "TW": "Taiwan (not in M49)", "XK": "Kosovo (not in M49)",
                    "GB-ENG": "England", "GB-SCT": "Scotland", "GB-WLS": "Wales", "GB-NIR": "Northern Ireland"}},
        # The game shows the common English short name where the UN's formal short name differs. Any other
        # difference between a game name and the UN name is a spelling error.
        "display": {"BO": "Bolivia", "BN": "Brunei", "CG": "Republic of the Congo", "CI": "Côte d'Ivoire", "KP": "North Korea",
                    "IR": "Iran", "LA": "Laos", "FM": "Micronesia", "NL": "Netherlands", "KR": "South Korea", "MD": "Moldova",
                    "RU": "Russia", "ST": "São Tomé and Príncipe", "SY": "Syria", "TZ": "Tanzania", "US": "United States",
                    "VE": "Venezuela", "VN": "Vietnam", "VA": "Vatican City", "PS": "Palestine"},
        "expected_count": 199})


# ---------------------------------------------------------------- United States
CENSUS_STATES = """01 AL Alabama|02 AK Alaska|04 AZ Arizona|05 AR Arkansas|06 CA California|08 CO Colorado|09 CT Connecticut|10 DE Delaware|12 FL Florida|13 GA Georgia|15 HI Hawaii|16 ID Idaho|17 IL Illinois|18 IN Indiana|19 IA Iowa|20 KS Kansas|21 KY Kentucky|22 LA Louisiana|23 ME Maine|24 MD Maryland|25 MA Massachusetts|26 MI Michigan|27 MN Minnesota|28 MS Mississippi|29 MO Missouri|30 MT Montana|31 NE Nebraska|32 NV Nevada|33 NH New Hampshire|34 NJ New Jersey|35 NM New Mexico|36 NY New York|37 NC North Carolina|38 ND North Dakota|39 OH Ohio|40 OK Oklahoma|41 OR Oregon|42 PA Pennsylvania|44 RI Rhode Island|45 SC South Carolina|46 SD South Dakota|47 TN Tennessee|48 TX Texas|49 UT Utah|50 VT Vermont|51 VA Virginia|53 WA Washington|54 WV West Virginia|55 WI Wisconsin|56 WY Wyoming"""
# U.S. Census Bureau, 2020 Census Apportionment Results, Table 2 "Resident Population for the 50 States, the
# District of Columbia, and Puerto Rico: 2020 Census" (April 1, 2020), apportionment-2020-table02.pdf
POP2020 = {"AL": 5024279, "AK": 733391, "AZ": 7151502, "AR": 3011524, "CA": 39538223, "CO": 5773714, "CT": 3605944, "DE": 989948,
           "FL": 21538187, "GA": 10711908, "HI": 1455271, "ID": 1839106, "IL": 12812508, "IN": 6785528, "IA": 3190369, "KS": 2937880,
           "KY": 4505836, "LA": 4657757, "ME": 1362359, "MD": 6177224, "MA": 7029917, "MI": 10077331, "MN": 5706494, "MS": 2961279,
           "MO": 6154913, "MT": 1084225, "NE": 1961504, "NV": 3104614, "NH": 1377529, "NJ": 9288994, "NM": 2117522, "NY": 20201249,
           "NC": 10439388, "ND": 779094, "OH": 11799448, "OK": 3959353, "OR": 4237256, "PA": 13002700, "RI": 1097379, "SC": 5118425,
           "SD": 886667, "TN": 6910840, "TX": 29145505, "UT": 3271616, "VT": 643077, "VA": 8631393, "WA": 7705281, "WV": 1793716,
           "WI": 5893718, "WY": 576851}
POP2020_TOTAL_50_PLUS_DC, POP2020_DC = 331449281, 689545
# en.wikipedia.org "List of capitals in the United States" (state capitals table), read 2026-12-05
CAPITALS = {"AL": "Montgomery", "AK": "Juneau", "AZ": "Phoenix", "AR": "Little Rock", "CA": "Sacramento", "CO": "Denver", "CT": "Hartford",
            "DE": "Dover", "FL": "Tallahassee", "GA": "Atlanta", "HI": "Honolulu", "ID": "Boise", "IL": "Springfield", "IN": "Indianapolis",
            "IA": "Des Moines", "KS": "Topeka", "KY": "Frankfort", "LA": "Baton Rouge", "ME": "Augusta", "MD": "Annapolis", "MA": "Boston",
            "MI": "Lansing", "MN": "Saint Paul", "MS": "Jackson", "MO": "Jefferson City", "MT": "Helena", "NE": "Lincoln", "NV": "Carson City",
            "NH": "Concord", "NJ": "Trenton", "NM": "Santa Fe", "NY": "Albany", "NC": "Raleigh", "ND": "Bismarck", "OH": "Columbus",
            "OK": "Oklahoma City", "OR": "Salem", "PA": "Harrisburg", "RI": "Providence", "SC": "Columbia", "SD": "Pierre", "TN": "Nashville",
            "TX": "Austin", "UT": "Salt Lake City", "VT": "Montpelier", "VA": "Richmond", "WA": "Olympia", "WV": "Charleston", "WI": "Madison",
            "WY": "Cheyenne"}
# en.wikipedia.org "List of U.S. states by date of admission to the Union" (ratification dates for the 13), read 2026-12-05
ADMIT = "DE 1787-12-07|PA 1787-12-12|NJ 1787-12-18|GA 1788-01-02|CT 1788-01-09|MA 1788-02-06|MD 1788-04-28|SC 1788-05-23|NH 1788-06-21|VA 1788-06-25|NY 1788-07-26|NC 1789-11-21|RI 1790-05-29|VT 1791-03-04|KY 1792-06-01|TN 1796-06-01|OH 1803-03-01|LA 1812-04-30|IN 1816-12-11|MS 1817-12-10|IL 1818-12-03|AL 1819-12-14|ME 1820-03-15|MO 1821-08-10|AR 1836-06-15|MI 1837-01-26|FL 1845-03-03|TX 1845-12-29|IA 1846-12-28|WI 1848-05-29|CA 1850-09-09|MN 1858-05-11|OR 1859-02-14|KS 1861-01-29|WV 1863-06-20|NV 1864-10-31|NE 1867-03-01|CO 1876-08-01|ND 1889-11-02|SD 1889-11-02|MT 1889-11-08|WA 1889-11-11|ID 1890-07-03|WY 1890-07-10|UT 1896-01-04|OK 1907-11-16|NM 1912-01-06|AZ 1912-02-14|AK 1959-01-03|HI 1959-08-21"


def usa():
    st = [dict(zip(("fips", "usps", "name"), s.split(" ", 2))) for s in CENSUS_STATES.split("|")]
    assert len(st) == 50
    assert sum(POP2020.values()) == POP2020_TOTAL_50_PLUS_DC - POP2020_DC
    adm = [a.split() for a in ADMIT.split("|")]
    for s in st:
        s["capital"] = CAPITALS[s["usps"]]
        s["pop2020"] = POP2020[s["usps"]]
        s["admitted"] = [d for a, d in adm if a == s["usps"]][0]
        s["order"] = [i + 1 for i, (a, _) in enumerate(adm) if a == s["usps"]][0]
    write("us_states", {
        "source": {"states": {"publisher": "U.S. Census Bureau", "title": "2020 FIPS state codes (national_state2020.txt)",
                              "url": "https://www2.census.gov/geo/docs/reference/codes2020/national_state2020.txt", "read": READ},
                   "pop2020": {"publisher": "U.S. Census Bureau", "title": "2020 Census Apportionment Results, Table 2: Resident Population (April 1, 2020)",
                               "url": "https://www2.census.gov/programs-surveys/decennial/2020/data/apportionment/apportionment-2020-table02.pdf", "read": READ,
                               "total_50_states": POP2020_TOTAL_50_PLUS_DC - POP2020_DC},
                   "capital": {"title": "List of capitals in the United States (state capitals)", "url": "https://en.wikipedia.org/wiki/List_of_capitals_in_the_United_States", "read": READ},
                   "admitted": {"title": "List of U.S. states by date of admission to the Union", "url": "https://en.wikipedia.org/wiki/List_of_U.S._states_by_date_of_admission_to_the_Union", "read": READ}},
        "states": st})


# ---------------------------------------------------------------- New York counties
def ny():
    # U.S. Census Bureau 2020 county FIPS codes for New York (st36_ny_cou2020.txt), read 2026-12-05: 62 counties
    names = "Albany Allegany Bronx Broome Cattaraugus Cayuga Chautauqua Chemung Chenango Clinton Columbia Cortland Delaware Dutchess Erie Essex Franklin Fulton Genesee Greene Hamilton Herkimer Jefferson Kings Lewis Livingston Madison Monroe Montgomery Nassau New_York Niagara Oneida Onondaga Ontario Orange Orleans Oswego Otsego Putnam Queens Rensselaer Richmond Rockland St._Lawrence Saratoga Schenectady Schoharie Schuyler Seneca Steuben Suffolk Sullivan Tioga Tompkins Ulster Warren Washington Wayne Westchester Wyoming Yates".split()
    rows = [{"fips": "36%03d" % (2 * i + 1), "name": n.replace("_", " ")} for i, n in enumerate(names)]
    assert len(rows) == 62
    write("ny_counties", {
        "source": {"publisher": "U.S. Census Bureau", "title": "2020 county FIPS codes, New York (st36_ny_cou2020.txt)",
                   "url": "https://www2.census.gov/geo/docs/reference/codes2020/cou/st36_ny_cou2020.txt", "read": READ,
                   "pop2020_state_total": POP2020["NY"], "pop2020_source": "Census 2020 Table 2 (us_states.json)"},
        "counties": rows})


# ---------------------------------------------------------------- NYC NTAs, subway, historic districts
def nyc():
    feats = json.load(open(os.path.join(RAW, "nyc", "nta2020.geojson"), encoding="utf-8"))["features"]
    rows = sorted(({"nta2020": f["properties"]["nta2020"], "name": f["properties"]["ntaname"], "boro": f["properties"]["boroname"]}
                   for f in feats if str(f["properties"]["ntatype"]) == "0"), key=lambda r: r["nta2020"])
    assert len(rows) == 197
    write("nyc_nta2020", {
        "source": {"publisher": "NYC Department of City Planning", "title": "2020 Neighborhood Tabulation Areas (NTAs), NYC Open Data 9nt8-h7nd",
                   "url": "https://data.cityofnewyork.us/resource/9nt8-h7nd.json", "read": READ,
                   "note": "the 197 residential NTAs (ntatype 0) of 262; the live API (ntatype counts 0:197, 5:1, 6:8, 7:14, 8:2, 9:40) and its 197 codes and names matched data/raw/nyc/nta2020.geojson on 2026-12-05"},
        "ntas": rows})

    rows = list(csv.DictReader(open(os.path.join(RAW, "subway", "MTA_Subway_Stations_20260526.csv"), encoding="utf-8")))
    sub = [r for r in rows if r["Division"] != "SIR"]
    cx = {}
    for r in sub:
        cx.setdefault(r["Complex ID"], {"complex_id": r["Complex ID"], "stations": set(), "names": set()})
        cx[r["Complex ID"]]["stations"].add(r["Station ID"]); cx[r["Complex ID"]]["names"].add(r["Stop Name"])
    # the complex's own name in "MTA Subway Stations and Complexes" (e.g. "Lexington Av/51-53 Sts")
    for r in csv.DictReader(open(os.path.join(RAW, "subway", "MTA_Subway_Stations_and_Complexes_20260503.csv"), encoding="utf-8")):
        if r["Complex ID"] in cx:
            cx[r["Complex ID"]]["names"].add(r["Stop Name"])
    out = [{"complex_id": k, "stations": len(v["stations"]), "names": sorted(v["names"])} for k, v in sorted(cx.items(), key=lambda kv: int(kv[0]))]
    assert sum(c["stations"] for c in out) == 472 and len(out) == 424
    write("nysub_complexes", {
        "source": {"publisher": "MTA via NY Open Data", "title": "MTA Subway Stations (39hk-dx4f), export 2026-05-26 (data/raw/subway)",
                   "url": "https://data.ny.gov/resource/39hk-dx4f.json", "read": READ,
                   "note": "subway only (Staten Island Railway is context); live API on 2026-12-05: 496 GTFS stops, 493 station ids, 445 complexes incl. 21 SIR = 472 stations / 424 complexes, stop names unchanged",
                   "stations": 472},
        "complexes": out})

    sys.path.insert(0, HERE)
    b = open(os.path.join(RAW, "lpc", "Historic_Districts.dbf"), "rb").read()
    n, hl, rl = struct.unpack("<IHH", b[4:12])
    fields = [(b[i:i + 11].split(b"\0")[0].decode(), b[i + 16]) for i in range(32, hl - 1, 32)]
    recs = []
    for k in range(n):
        o = hl + k * rl
        if b[o:o + 1] == b"*":
            continue
        p, r = o + 1, {}
        for name, ln in fields:
            r[name] = b[p:p + ln].decode("utf-8", "replace").strip(); p += ln
        if r["current_"] == "Yes" and r["status_of_"] == "DESIGNATED":
            recs.append({"lp": r["lp_number"], "name": r["area_name"], "boro": r["borough"]})
    recs.sort(key=lambda r: r["lp"])
    write("nyhd_lpc", {
        "source": {"publisher": "NYC Landmarks Preservation Commission", "title": "Historic Districts, NYC Open Data skyk-mpzq (mirror in data/raw/lpc)",
                   "url": "https://data.cityofnewyork.us/resource/skyk-mpzq.json", "read": READ,
                   "note": "159 designated records in the mirror; the live API listed 157 on 2026-12-05, the same records without LP-02692 Beverley Square West and LP-02693 Ditmas Park West (designated after the API snapshot was last refreshed, or withdrawn from it: re-check before a release)"},
        "districts": recs})


# ---------------------------------------------------------------- Philippines
def ph():
    import glob
    provs = []
    for fn in sorted(glob.glob(os.path.join(RAW, "faeldon", "psgc2026q3_hires", "regions", "*.json"))):
        for o in json.load(open(fn, encoding="utf-8"))["objects"].values():
            for g in o["geometries"]:
                p = g["properties"]
                if p.get("geo_level") == "Prov":
                    provs.append({"psgc": p["adm2_psgc"], "name": p["adm2_en"], "region_psgc": p["adm1_psgc"]})
    provs.sort(key=lambda r: r["psgc"])
    assert len(provs) == 82, len(provs)
    # PSA, 2024 Census of Population (POPCEN), region totals as printed in the PSGC 3Q 2026 publication
    # (psgc.csv rows with Geographic Level "Reg"; mirror github.com/faeldon/philippines-psgc-shapefiles data/psgc/2026-3q/psgc.csv,
    # psa.gov.ph refuses automated reads); every value also agrees with en.wikipedia.org "Regions of the Philippines".
    regions = {"National Capital Region (NCR)": 14001751, "Cordillera Administrative Region (CAR)": 1808985,
               "Region I (Ilocos Region)": 5342453, "Region II (Cagayan Valley)": 3777608, "Region III (Central Luzon)": 12989074,
               "Region IV-A (CALABARZON)": 16933234, "MIMAROPA Region": 3245446, "Region V (Bicol Region)": 6064426,
               "Region VI (Western Visayas)": 4861911, "Negros Island Region (NIR)": 4904944, "Region VII (Central Visayas)": 6640875,
               "Region VIII (Eastern Visayas)": 4625929, "Region IX (Zamboanga Peninsula)": 5089934, "Region X (Northern Mindanao)": 5178326,
               "Region XI (Davao Region)": 5389422, "Region XII (SOCCSKSARGEN)": 4462776, "Region XIII (Caraga)": 2865196,
               "Bangsamoro Autonomous Region In Muslim Mindanao (BARMM)": 4545486}
    write("ph_psgc", {
        "source": {"publisher": "Philippine Statistics Authority", "title": "Philippine Standard Geographic Code (PSGC), 3Q 2026, with 2024 POPCEN counts",
                   "url": "https://psa.gov.ph/classification/psgc", "read": READ,
                   "via": "faeldon/philippines-json-maps v1.1.1 (provinces) and faeldon/philippines-psgc-shapefiles data/psgc/2026-3q/psgc.csv (region rows)",
                   "rule": "a province's PSA count includes its component and independent component cities (Dagupan, Naga, Santiago, Ormoc, Cotabato City) and excludes only highly urbanized cities and the units PSGC lists outside every province (City of Isabela, the BARMM Special Geographic Area)"},
        "provinces": provs, "ncr": {"name": "Metro Manila", "cities": 17},
        "regions_pop2024": regions, "national_pop2024": sum(regions.values())})

    rows = list(csv.DictReader(open(os.path.join(RAW, "psa", "psgc_2026q3_baguio.csv"), encoding="utf-8")))
    write("ph_baguio", {
        "source": {"publisher": "Philippine Statistics Authority", "title": "PSGC 3Q 2026, City of Baguio rows (2024 POPCEN counts)",
                   "url": "https://psa.gov.ph/classification/psgc", "read": READ, "via": "data/raw/psa/psgc_2026q3_baguio.csv"},
        "city": {"psgc": rows[0]["psgc"], "name": rows[0]["name"], "pop2024": int(rows[0]["pop_2024"])},
        "barangays": [{"psgc": r["psgc"], "name": r["name"], "pop2024": int(r["pop_2024"])} for r in rows[1:]]})

    # PSA PSGC: the 16 cities and 1 municipality of NCR
    mm = ["City of Caloocan", "City of Las Piñas", "City of Makati", "City of Malabon", "City of Mandaluyong", "City of Manila",
          "City of Marikina", "City of Muntinlupa", "City of Navotas", "City of Parañaque", "Pasay City", "City of Pasig", "Pateros",
          "Quezon City", "City of San Juan", "City of Taguig", "City of Valenzuela"]
    write("ph_ncr", {
        "source": {"publisher": "Philippine Statistics Authority", "title": "PSGC 3Q 2026, National Capital Region: 16 cities and 1 municipality",
                   "url": "https://psa.gov.ph/classification/psgc", "read": READ, "pop2024": 14001751},
        "lgus": mm})


if __name__ == "__main__":
    m49(); usa(); ny(); nyc(); ph()
