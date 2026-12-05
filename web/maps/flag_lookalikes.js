/* Flags that are easy to confuse (World Flags: docs/flags.md). Each group lists country ids (the world game's) and one
   line on how to tell them apart, as the flag files in web/flags draw them. A country can be in several groups.
   Used by the "which is this country's flag?" choices (its lookalikes are always among them) and the Lookalikes quiz. */
window.KM_LOOKALIKES = [
  { ids: ['TD', 'RO', 'AD', 'MD'], note: 'Chad and Romania are both blue, yellow and red; Chad’s blue is darker. Andorra and Moldova add a coat of arms in the middle.' },
  { ids: ['ID', 'MC', 'PL'], note: 'Indonesia and Monaco are both red over white: on a real pole Monaco’s flag is squarer, but here they look the same. Poland is the other way round: white over red.' },
  { ids: ['IE', 'CI', 'IT'], note: 'From the pole: Ireland is green, white, orange; Côte d’Ivoire is orange, white, green; Italy is green, white, red.' },
  { ids: ['IT', 'MX'], note: 'Mexico has an eagle on a cactus in the middle and a darker green. Italy is plain.' },
  { ids: ['NL', 'LU', 'HR', 'PY'], note: 'Red, white and blue across: the Netherlands is plain with dark blue, Luxembourg plain with sky blue, Croatia has a red-and-white checked shield, Paraguay a round emblem.' },
  { ids: ['RU', 'SK', 'SI', 'RS'], note: 'White, blue, red: Russia is plain, Slovakia has a shield with a white double cross, Slovenia a small shield near the top corner. Serbia is red, blue, white with an eagle.' },
  { ids: ['AU', 'NZ'], note: 'Both are blue with the Union Jack. Australia has six white stars (a big one under the Union Jack); New Zealand has four red stars edged in white.' },
  { ids: ['NO', 'IS', 'DK', 'FI', 'SE'], note: 'Nordic crosses: Denmark is a white cross on red, Norway a blue cross edged in white on red, Iceland a red cross edged in white on blue, Finland a blue cross on white, Sweden a yellow cross on blue.' },
  { ids: ['ML', 'SN', 'GN', 'CM'], note: 'Up and down stripes: Mali is green, yellow, red; Senegal is the same with a green star; Guinea is red, yellow, green; Cameroon is green, red, yellow with a yellow star.' },
  { ids: ['GH', 'BO', 'LT', 'ET'], note: 'Red, yellow, green across: Ghana has a black star, Bolivia a coat of arms. Lithuania is yellow, green, red; Ethiopia green, yellow, red with a blue disc.' },
  { ids: ['QA', 'BH'], note: 'White with a jagged edge: Qatar is maroon with nine points, Bahrain red with five.' },
  { ids: ['EG', 'IQ', 'YE'], note: 'Red, white, black: Egypt has a golden eagle, Iraq green Arabic writing, and Yemen is plain.' },
  { ids: ['HT', 'LI'], note: 'Blue over red: Haiti has a coat of arms on a white panel in the middle, Liechtenstein a gold crown in the top corner.' },
  { ids: ['CO', 'EC', 'VE'], note: 'Yellow, blue, red: Colombia’s yellow fills half the flag; Ecuador is the same with a coat of arms; Venezuela’s stripes are equal with an arc of white stars.' },
  { ids: ['HN', 'NI', 'SV', 'AR', 'GT'], note: 'Blue and white: Honduras has five blue stars, El Salvador an emblem in a green wreath, Nicaragua a triangle in a ring of gold words, Argentina light blue with a golden sun. Guatemala’s stripes run up and down.' },
  { ids: ['US', 'LR', 'MY'], note: 'Red and white stripes with a blue corner: the United States has 50 stars, Liberia one big star, Malaysia a yellow crescent and star.' },
  { ids: ['JP', 'BD', 'PW'], note: 'A disc: Japan is red on white, Bangladesh red on green, Palau yellow on blue.' },
  { ids: ['AT', 'LV', 'LB'], note: 'Red, white, red: Austria’s stripes are equal, Latvia’s red is darker with a thin white stripe, Lebanon has a green cedar tree.' },
  { ids: ['BE', 'DE'], note: 'Black, yellow, red: Belgium’s stripes run up and down, Germany’s across.' },
  { ids: ['HU', 'BG', 'IR', 'TJ'], note: 'Across: Hungary is red, white, green; Bulgaria white, green, red; Iran green, white, red with a red emblem; Tajikistan red, white, green with a gold crown.' },
  { ids: ['TR', 'TN'], note: 'Red with a white crescent and star: Tunisia’s sit in a white disc in the middle, Türkiye’s are nearer the pole with no disc.' },
  { ids: ['AE', 'KW', 'JO', 'PS', 'SD'], note: 'Green, white, black and red: the UAE has a red band by the pole, Kuwait a black trapezoid, Jordan and Palestine a red triangle (Jordan’s has a white star), Sudan a green triangle.' },
  { ids: ['IN', 'NE'], note: 'Orange, white, green across: India has a blue wheel in the middle, Niger an orange disc.' },
  { ids: ['XK', 'BA'], note: 'Blue with gold and white stars: Kosovo has a gold map of the country under six stars, Bosnia and Herzegovina a yellow triangle beside a line of stars.' },
  { ids: ['SO', 'FM'], note: 'White stars on light blue: Somalia has one big star, Micronesia four.' }
];
/* twins: identical in these flag files, so never offered against each other (either is a right answer) */
window.KM_FLAG_TWINS = [['ID', 'MC']];
