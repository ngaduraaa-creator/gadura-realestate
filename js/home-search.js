/* =========================================================
   GADURA REAL ESTATE — HOME SEARCH LINKS
   Turns what a visitor types (area, ZIP, MLS number or street) into a search that
   homes.gadurarealestate.com understands.

   Area searches must open /idx/results/listings. The map page (/idx/map/mapsearch) loads its own
   fixed box around Richmond Hill and ignores any area in the link. The results page needs numeric
   area codes and one zipcode[] per ZIP: it ignores names (city=Ozone+Park) and returns nothing for
   comma lists (zipcode=11416,11417). Checked in Chrome against the live search 2026-12-15. Area codes
   come from the options on /idx/search/advanced.
   scripts/dgp/test_home_search_links.py stops the old formats from coming back.
   ========================================================= */
(function (root) {
  'use strict';
  var MAP = 'https://homes.gadurarealestate.com/idx/map/mapsearch'; // always opens on Richmond Hill
  var BASE = 'https://homes.gadurarealestate.com/idx/results/listings';
  var ADVANCED = 'https://homes.gadurarealestate.com/idx/search/advanced';
  // 1 = Residential, 7 = Residential Income (two- to four-family), 5 = Residential Lease
  var TYPES = { buy: ['pt[]=1', 'pt[]=7'], rent: ['pt=5'] };
  var COUNTIES = {"queens":"392","queens county":"392","brooklyn":"2354","kings":"2354","kings county":"2354","nassau":"205","nassau county":"205","suffolk":"175","suffolk county":"175","long island":"205,175","queens and long island":"392,205,175","queens & long island":"392,205,175"};
  var ZIPS = {"holliswood":"11423","st albans":"11412","south jamaica":"11433,11434","richmond hill":"11418,11419","south richmond hill":"11419","richmond hill south":"11419","north ozone park":"11417","bergen beach":"11234","mill basin":"11234","flatlands":"11234","marine park":"11234","flatbush":"11226,11210","east flatbush":"11203","canarsie":"11236","east new york":"11207,11208","greenpoint":"11222","bay ridge":"11209","williamsburg":"11211,11249","bensonhurst":"11204,11214","windsor terrace":"11218","prospect heights":"11238","prospect lefferts gardens":"11225","sunset park":"11220,11232","bedford stuyvesant":"11221,11233","bed stuy":"11221,11233","cobble hill":"11201","gravesend":"11223","dyker heights":"11228","bushwick":"11221,11237","sheepshead bay":"11235","borough park":"11219","downtown brooklyn":"11201","brighton beach":"11235","brooklyn heights":"11201","crown heights":"11213,11225","brownsville":"11212","midwood":"11230","fort greene":"11205","clinton hill":"11238","park slope":"11215,11217","kensington":"11218","cold spring harbor, suffolk":"11724","five towns":"11516,11557,11559,11598","floral park, nassau":"11001,11002","inwood, nassau":"11096","inwood, manhattan":"10034,10040","north amityville":"11701","setauket east setauket":"11733","st james":"11780","allerton":"10467,10469","baychester":"10469,10475","bedford park":"10458,10468","belmont":"10458","castle hill":"10473","city island":"10464","co op city":"10475","concourse":"10451,10452","country club":"10465","east tremont":"10460","eastchester, bronx":"10466,10469","edenwald":"10466","fieldston":"10471","fordham":"10458","highbridge":"10452","hunts point":"10474","kingsbridge":"10463","longwood":"10455,10459","melrose":"10451","morris park":"10461,10462","morrisania":"10456","mott haven":"10451,10454","mount hope":"10453,10457","norwood":"10458,10467","parkchester":"10462","pelham bay":"10465","riverdale":"10463,10471","schuylerville, bronx":"10465","soundview":"10472,10473","spuyten duyvil":"10463","throgs neck":"10465","tremont":"10453,10457","university heights":"10453","wakefield, bronx":"10466","west farms":"10460","westchester square":"10461","williamsbridge":"10467,10469","woodlawn":"10470","bath beach":"11214","boerum hill":"11201,11217","carroll gardens":"11231","coney island":"11224","dumbo":"11201","georgetown":"11234","gowanus":"11215,11217,11231","manhattan beach":"11235","battery park city":"10280,10281,10282","chelsea":"10001,10011","chelsea, staten island":"10314","chinatown":"10002,10013","east harlem":"10029,10035","east village":"10003,10009","financial district":"10004,10005,10006,10038","flatiron":"10010,10011","gramercy":"10003,10010","greenwich village":"10003,10011,10012,10014","hamilton heights":"10031,10032","harlem":"10026,10027,10030,10037","hells kitchen":"10019,10036","lincoln square":"10023","little italy":"10012,10013","lower east side":"10002","marble hill":"10463","midtown east":"10017,10022","midtown west":"10018,10019,10036","morningside heights":"10025,10027","murray hill":"11358","murray hill, manhattan":"10016","noho":"10003,10012","nolita":"10012,10013","roosevelt island":"10044","soho":"10012,10013","tribeca":"10007,10013","two bridges":"10002,10038","upper east side":"10021,10028,10065,10075,10128","upper west side":"10023,10024,10025,10069","washington heights":"10032,10033,10040","west harlem":"10027,10031","west village":"10014","auburndale":"11358","jamaica hills":"11432","rockaway":"11691,11692,11693,11694,11697","sunnyside, staten island":"10301","annadale":"10312","arden heights":"10312","arlington":"10303","bay terrace":"11360","bloomfield":"10314","bulls head":"10314","castleton corners":"10314","charleston":"10309","clifton":"10304,10305","concord":"10304","dongan hills":"10305,10306","elm park":"10302","eltingville":"10312","emerson hill":"10304","graniteville":"10303","grant city":"10306","great kills":"10308","greenridge":"10312","grymes hill":"10301,10304","heartland village":"10314","howland hook":"10303","huguenot, staten island":"10312","lighthouse hill":"10306","livingston":"10301","manor heights":"10314","mariners harbor":"10303","new brighton":"10301","new dorp":"10306","new springville":"10314","oakwood":"10306","park hill":"10304","pleasant plains":"10309","port ivory":"10303","port richmond":"10302","princes bay":"10309","randall manor":"10301,10310","rosebank":"10305","rossville":"10309","silver lake":"10301","south beach":"10305","st george":"10301","stapleton":"10304","todt hill":"10304,10314","tompkinsville":"10301,10304","tottenville":"10307","travis":"10314","west brighton":"10310","westerleigh":"10314","woodrow":"10312","red hook":"11231","wakefield":"10466","huguenot":"10312","bay terrace, staten island":"10306","floral park, queens":"11001,11004","lic":"11101"};
  var CITIES = {"accord":"158","addisleigh park":"251","adirondack":"281","afton":"318","airmont":"384","albany":"463","albertson":"487","altamont":"901","amagansett":"1017","amawalk":"1029","amenia":"1066","amity harbor":"1115","amityville":"1116","amsterdam":"1134","ancram":"1174","ancramdale":"1175","andes":"1202","aquebogue":"1410","ardsley":"1516","ardsley on hudson":"1518","arkville":"1580","armonk":"1631","arverne":"1733","asharoken":"1760","astoria":"1872","athens":"1897","athol":"1914","atlantic beach":"1949","austerlitz":"2104","ava":"2134","babylon":"2260","baiting hollow":"2342","baldwin":"2407","baldwin harbor":"2413","baldwin place":"2416","balmville":"2454","baltimore":"2463","bardonia":"2555","barneveld":"2627","barryville":"2699","bay shore":"2900","bayport":"2938","bayside":"2943","bayswater":"62071","bayville":"2956","beach lake":"3045","beacon":"3054","bearsville":"3108","bedford":"3219","bedford corners":"3225","bedford hills":"3228","beechhurst":"3271","belle harbor":"3382","belle terre":"3398","bellerose":"3421","bellerose manor":"3422","bellerose village":"3424","bellmore":"3468","bellport":"3471","bellvale":"3479","berlin":"3753","berne":"3781","bethel":"3869","bethpage":"3904","big flats":"4011","big indian":"4016","binghamton":"4141","blauvelt":"4409","blooming grove":"4476","bloomingburg":"4482","bloomington":"4502","bloomville":"4513","blue point":"4579","bohemia":"4826","boiceville":"4828","bolton landing":"4875","bovina center":"5119","brant lake":"5398","brentwood":"5492","brewster":"5517","briarcliff manor":"5528","briarwood":"5530","bridgehampton":"5552","bridgeport":"5556","brightwaters":"5632","broad channel":"5735","bronx":"5815","bronxville":"5816","brookhaven":"5845","brookville":"5919","buchanan":"6129","bullville":"6301","burlingham":"6391","cairo":"6714","callicoon":"6810","callicoon center":"6811","calverton":"6835","cambria heights":"6867","camden":"6898","campbell hall":"6997","canaan":"7038","carle place":"7296","carlisle":"7310","carmel":"7352","cassville":"7605","catskill":"7709","cedarhurst":"7860","center moriches":"7940","centereach":"7962","centerport":"7968","central islip":"8028","central valley":"8039","centre island":"8056","chappaqua":"8208","chatham":"8316","cherry grove":"8430","chester":"8493","chestertown":"8527","chestnut ridge":"8544","circleville":"8804","claryville":"8997","claverack":"9004","clinton corners":"9295","clintondale":"9298","cochecton":"9473","coeymans":"9511","cold brook":"9570","cold spring":"9577","cold spring harbor":"9578","college point":"9695","colonie":"9773","colts neck":"9804","commack":"9899","congers":"10036","cooperstown":"10181","copake":"10198","copiague":"10217","coram":"10250","corneil estates":"10312","cornwall":"10354","cornwall bridge":"10357","cornwall on hudson":"10359","corona":"10367","cortlandt manor":"10407","cottekill":"10462","cove neck":"10570","coxsackie":"10635","cragsmoor":"10670","craryville":"10731","crompond":"10902","cross river":"10953","croton on hudson":"10984","cuddebackville":"11100","cutchogue":"11247","damascus":"11423","danbury":"11438","davis park":"11607","deer park":"11814","delancey":"11901","delanson":"11909","delhi":"11938","denver":"12089","deposit":"12103","dix hills":"12381","dobbs ferry":"12424","douglaston":"12639","dover plains":"12671","downsville":"12698","dunnellon":"13028","durham":"13083","east atlantic beach":"13254","east branch":"13281","east brunswick":"13290","east chatham":"13313","east elmhurst":"13352","east farmingdale":"13364","east hampton":"13406","east hills":"13426","east islip":"13434","east marion":"13483","east meadow":"13491","east meredith":"13492","east moriches":"13506","east northport":"13518","east norwich":"13520","east patchogue":"13538","east quogue":"13569","east rockaway":"13578","east setauket":"13592","east williston":"13650","eastchester":"13671","eastport":"13720","edgemere":"13869","eldred":"14161","elizaville":"14237","ellenville":"14346","elmhurst":"14457","elmira":"14464","elmont":"14473","elmsford":"14484","elwood":"14553","englewood":"14708","esopus":"14895","essex":"14915","fair harbor":"15350","fairfield":"15414","fallsburg":"15601","far rockaway":"15633","farmingdale":"15682","farmingville":"15709","ferndale":"15889","fire island pines":"16002","fishkill":"16047","flanders":"16103","fleetwood":"16137","fleischmanns":"16139","floral park":"16200","florida":"16237","flushing":"16277","forest hills":"16399","forestburgh":"16423","fort edward":"16521","fort montgomery":"16604","fort salonga":"16639","franklin":"16892","franklin square":"16915","freeport":"17034","fremont":"17057","fremont center":"17061","fresh meadows":"17087","fultonham":"17247","garden city":"17454","garden city park":"17463","garden city south":"17464","gardiner":"17488","garnerville":"17538","garrison":"17563","germantown":"17793","ghent":"17819","gilboa":"17888","glen cove":"18057","glen head":"18077","glen oaks":"18086","glen spey":"18102","glen wild":"18106","glendale":"18144","glenford":"18169","glenham":"18172","glenwood landing":"18244","gloversville":"18274","godeffroy":"18295","goldens bridge":"18358","goshen":"18532","grahamsville":"18624","granite springs":"18772","great neck":"18958","great neck plaza":"59606","great river":"18962","greenburgh":"19064","greenfield park":"19110","greenlawn":"19120","greenport":"19131","greenvale":"19159","greenville":"19181","greenwich":"19203","greenwood lake":"19235","hadley":"19632","haines falls":"19678","halesite":"19706","hamden":"19793","hampton bays":"19904","hancock":"19928","hankins":"19945","harriman":"20178","harris":"20192","harrison":"20215","hartford":"20269","hartsdale":"20312","hastings on hudson":"20404","hauppauge":"20450","haverstraw":"20480","hawthorne":"20531","head of the harbor":"20635","hempstead":"20807","henderson":"20822","hewlett":"21009","hewlett bay park":"21011","hewlett harbor":"21012","hewlett neck":"21013","hicksville":"21070","high falls":"21111","highland":"21156","highland falls":"21163","highland lake":"21170","highland mills":"21172","hillburn":"21235","hillsdale":"21307","holbrook":"21495","hollis":"21568","hollis hills":"56501","holmes":"21636","holtsville":"21663","hoosick falls":"21788","hopewell junction":"21840","howard beach":"21989","howells":"22014","hudson":"22093","hudson falls":"22100","hughsonville":"22131","huguenot":"22138","hunter":"22202","huntington":"22235","huntington bay":"22242","huntington station":"22248","hurley":"22283","hurleyville":"22287","hyde park":"22354","inwood":"22668","irvington":"22791","island park":"22834","islandia":"22838","islip":"22853","islip terrace":"22855","jackson heights":"22949","jamaica":"23004","jamaica est":"56624","jamaica estates":"23008","jamesport":"23023","jefferson":"23217","jefferson valley":"23237","jeffersonville":"23244","jericho":"23299","jewett":"23358","johnson":"23410","katonah":"23754","kattskill bay":"23756","kauneonga lake":"23764","kenoza lake":"23999","kerhonkson":"24067","kew gardens":"24116","kew gardens hills":"24117","kiamesha lake":"24156","kinderhook":"24257","kings park":"24299","kings point":"24300","kingston":"24343","kismet":"24458","lagrangeville":"24951","lake george":"25083","lake grove":"25086","lake huntington":"25105","lake katrine":"25118","lake luzerne":"25133","lake peekskill":"25183","lake ronkonkoma":"25196","lake success":"25219","larchmont":"25598","lattingtown":"25691","laurel":"25717","laurel hollow":"25726","laurelton":"25735","lawrence":"25794","levittown":"26252","liberty":"26355","lido beach":"26399","lincolndale":"26528","lindenhurst":"26566","litchfield":"26676","little falls":"26731","little neck":"26750","livingston manor":"26839","lloyd harbor":"26861","lloyd neck":"26862","loch sheldrake":"26878","locust valley":"26944","long beach":"27088","long eddy":"27099","long island city":"27107","lumberland":"53899","lynbrook":"27668","mahopac":"27976","malba":"28017","malden on hudson":"28030","malverne":"28070","mamaroneck":"28072","manhasset":"28153","manhasset hills":"28154","manorhaven":"28224","manorville":"28225","margaretville":"28471","marlboro":"28584","maspeth":"28837","massapequa":"28843","massapequa park":"28844","mastic":"28859","mastic beach":"28860","matinecock":"28884","mattituck":"28911","maybrook":"28993","medford":"29525","melville":"29646","merrick":"29796","middle island":"29977","middle village":"29985","middleburgh":"30001","middlehope":"53900","middletown":"30045","mill neck":"30228","millbrook":"30255","miller place":"30278","millerton":"30308","millwood":"30382","milton":"30418","mineola":"30467","modena":"30673","mohegan lake":"30710","mongaup valley":"30774","monroe":"30826","monsey":"30858","montague":"30869","montauk":"30879","montebello":"30900","montgomery":"30947","monticello":"30975","montrose":"31018","moriches":"31195","mount kisco":"31497","mount marion":"31508","mount sinai":"31579","mount tremper":"31598","mount vernon":"31617","mountain dale":"31659","muttontown":"31891","myrtle beach":"31910","nanuet":"31961","napanoch":"31968","narrowsburg":"32006","naugatuck":"32081","neponsit":"32254","nesconset":"32265","neversink":"32304","new city":"32407","new fairfield":"32440","new hampton":"32465","new hyde park":"32523","new milford":"32596","new paltz":"32617","new rochelle":"32654","new suffolk":"32691","new windsor":"32730","new york":"32734","newburgh":"32788","newport":"32872","nissequogue":"33040","north babylon":"33210","north baldwin":"33211","north bellmore":"33221","north branch":"33244","north hills":"33372","north lindenhurst":"33413","north massapequa":"33432","north merrick":"33435","north miami beach":"33439","north new hyde park":"33452","north port":"33487","north salem":"33517","north valley stream":"33568","north woodmere":"33598","northport":"33665","northville":"33681","nyack":"33828","oak beach":"33850","oakdale":"33935","oakland":"33973","oakland gardens":"33982","obernburg":"34057","ocean bay park":"34071","ocean beach":"34073","oceanside":"34098","old bethpage":"34291","old brookville":"34295","old field":"34299","old greenwich":"34310","old westbury":"34360","olean":"34384","olivebridge":"34406","oneida":"34511","oneonta":"34522","orangeburg":"34616","orient":"34685","orient point":"34689","ossining":"34853","otisville":"34895","oyster bay":"35062","oyster bay cove":"35063","ozone park":"35080","palenville":"35183","palisades":"35202","parksville":"35574","patchogue":"35726","patterson":"35767","pawling":"35822","pearl river":"35909","peconic":"35944","peekskill":"35957","pelham":"35985","phillipsport":"36390","phoenicia":"36411","piermont":"36488","pine bush":"36584","pine island":"36617","pine plains":"36634","plainedge":"36881","plainview":"36909","plattekill":"36956","pleasant valley":"37044","pleasantville":"37069","point lookout":"37194","pomona":"37277","pond eddy":"37302","port chester":"37396","port ewen":"37409","port jefferson":"37426","port jefferson station":"37428","port jervis":"37429","port washington":"37471","poughkeepsie":"37626","poughquag":"37627","pound ridge":"37633","prattsville":"37762","preston hollow":"37822","purchase":"38066","purdys":"38073","putnam valley":"38099","queens village":"38193","queensbury":"38195","quioque":"38248","quogue":"38261","ravena":"38530","red hook":"38694","rego park":"38879","remsen":"38927","remsenburg":"38928","rensselaerville":"38957","rexford":"39102","rhinebeck":"39131","rhinecliff":"39132","richland":"39235","ridge":"39319","ridgewood":"39368","riverhead":"39557","rochdale":"39723","rochester":"39742","rock hill":"39787","rock tavern":"39808","rockaway beach":"39814","rockaway park":"39816","rockville centre":"39907","rocky point":"39949","ronkonkoma":"40090","roosevelt":"40100","roscoe":"40136","rosedale":"40191","rosendale":"40226","roslyn":"40260","roslyn estates":"40264","roslyn harbor":"40265","roslyn heights":"40266","ruby":"40467","rye":"40671","rye brook":"40674","sag harbor":"40742","sagaponack":"40748","saint albans":"40772","saint james":"40897","salisbury mills":"41119","salt point":"41142","saltaire":"41148","sands point":"41377","saratoga springs":"41547","saugerties":"41607","sayville":"41694","scarsdale":"41716","schenectady":"41739","schuylerville":"41794","sea cliff":"41914","seaford":"41932","seaview":"41974","selden":"42124","selkirk":"42134","setauket":"42218","shandaken":"42364","shelter island":"42575","shelter island heights":"42576","shirley":"42748","shokan":"42775","shoreham":"42788","shrub oak":"42828","sidney":"42877","slate hill":"43164","sleepy hollow":"43192","slingerlands":"43208","sloatsburg":"43216","smallwood":"43225","smithtown":"43283","somers":"43455","sound beach":"43532","south fallsburg":"43653","south farmingdale":"43654","south floral park":"43656","south hempstead":"43699","south huntington":"43709","south jamesport":"43714","south ozone park":"43784","south salem":"43834","south setauket":"43844","southampton":"43909","southfields":"43933","southold":"43943","sparkill":"43990","sparrowbush":"44002","speonk":"44078","spring glen":"44163","spring valley":"44213","springfield gardens":"44275","staatsburg":"44344","stamford":"44381|44379","stanfordville":"44417","staten island":"44537","stewart manor":"44700","stone ridge":"44822","stony brook":"44867","stony point":"44877","stormville":"44892","stuyvesant":"45085","suffern":"45112","sugar loaf":"45135","summitville":"45268","sundown":"45327","sunnyside":"45361","swan lake":"45499","syosset":"45664","syracuse":"45669","tannersville":"45834","tappan":"45847","tarrytown":"45873","thiells":"46200","thompson ridge":"46245","thompsonville":"46253","thornwood":"46295","ticonderoga":"46368","tillson":"46410","tivoli":"46516","tomkins cove":"46620","trenton":"46868","troy":"47001","tuckahoe":"47053","tuxedo park":"47221","ulster park":"47353","uniondale":"47470","unionville":"47491","upper brookville":"47571","valhalla":"48603","valley cottage":"48662","valley stream":"48691","verbank":"48894","verplanck":"48984","vestal":"49003","waccabuc":"49519","wading river":"49548","wainscott":"49587","wakefield":"49618","walden":"49640","wallkill":"49757","walton":"49834","wantagh":"49880","wappingers falls":"49892","warrensburg":"49992","warwick":"50034","washingtonville":"50100","wassaic":"50115","water mill":"50128","waterbury":"50134","watervliet":"50202","wawarsing":"50315","west babylon":"50669","west coxsackie":"50774","west gilgo beach":"50842","west harrison":"50866","west haverstraw":"50876","west hempstead":"50882","west hurley":"50893","west islip":"50898","west kill":"50907","west nyack":"50996","west park":"51010","west sayville":"51076","west shokan":"51080","westbrookville":"51175","westbury":"51176","westhampton":"51230","westhampton beach":"51232","westhampton dunes":"51233","westtown":"51332","wheatley heights":"51425","white lake":"51527","white plains":"51559","white sulphur springs":"51586","whitestone":"51648","williston park":"51961","willow":"51974","windham":"52157","windsor":"52181","wingdale":"52232","woodbourne":"52480","woodbury":"52501|52500","woodcliff lake":"52509","woodhaven":"52523","woodmere":"52570","woodridge":"52576","woodsburgh":"52597","woodside":"52603","woodstock":"52617","worcester":"52674","wurtsboro":"52755","wyandanch":"52759","yaphank":"52861","yonkers":"52939","yorktown heights":"52969","youngsville":"53002","yulan":"53022","manhattan":"32734","the bronx":"5815","new york city":"32734","nyc":"32734"};

  // "Inwood, Manhattan" must not open Inwood in Nassau: a place named with one of these uses ZIPS only.
  var CITY_BOROUGHS = { 'brooklyn': 1, 'manhattan': 1, 'bronx': 1, 'the bronx': 1, 'staten island': 1 };
  var STATE = /[ ,]+(?:usa|us|united states|united states of america|ny|nyc|new york|new york city)$/;
  var REGION = /[ ,]+(queens|brooklyn|manhattan|the bronx|bronx|staten island|nassau county|nassau|suffolk county|suffolk|long island)$/;
  var SHORT = { 's': 'south', 'so': 'south', 'n': 'north', 'no': 'north', 'e': 'east', 'w': 'west', 'ft': 'fort', 'mt': 'mount', 'hts': 'heights', 'saint': 'st', 'pk': 'park', 'bch': 'beach', 'vlg': 'village', 'gdns': 'gardens', 'rockaways': 'rockaway' };
  var STREET = /^(?:st|street|ave|av|avenue|rd|road|blvd|boulevard|pl|place|dr|drive|ln|lane|ct|court|ter|terrace|pkwy|parkway|tpke|tpk|turnpike|hwy|highway|way|expy|expressway|cir|circle|cres|crescent|loop|sq|square|plz|plaza|path|walk|row|concourse)$/;
  // Listings spell street types both ways ("Linden Blvd", "Linden Boulevard"); the tool matches part of a word,
  // so send the letters both spellings share.
  var SHARED = { st: 'st', street: 'st', ave: 'av', av: 'av', avenue: 'av', blvd: 'b', boulevard: 'b', rd: 'r', road: 'r', pl: 'pl', place: 'pl', ln: 'l', lane: 'l', ct: 'c', court: 'c', pkwy: 'p', parkway: 'p', tpke: 't', tpk: 't', turnpike: 't', hwy: 'h', highway: 'h', expy: 'exp', expressway: 'exp', concourse: 'conc' };
  var BEFORE_STREET = /^(?:on|near|at|in|off|around|by|of|between|corner|intersection|and|&|\/)$/; // "Hillside & Parsons Blvd": the street with a type
  // "St Albans" and "St Marks Ave" are names, not "<something> Street".
  var SAINT = /^(?:albans|james|george|johns?|marks|nicholas|pauls?|peters?|felix|edwards?|francis|charles|lukes|anns|marys|theresas?)$/;
  // Words people put around a place: "3 bedroom house for sale in ..."
  var FILLER = /^(?:a|an|the|my|and|with|for|in|on|near|at|around|by|off|to|of|sale|rent|rentals?|buy|find|show|me|search|see|view|all|any|cheap|nice|quiet|big|small|affordable|homes?|houses?|condos?|condominiums?|co-?ops?|apartments?|apts?|town ?houses?|multi|single|family|families|bedrooms?|beds?|br|bd|baths?|ba|listings?|propert(?:y|ies)|real|estate|places?|units?|studio|available)$/;
  var ABOUT_HOMES = /\d|\b(?:homes?|houses?|condos?|co-?ops?|apartments?|family|sale|rent|rentals?|in|near)\b/;

  function has(map, key) { return Object.prototype.hasOwnProperty.call(map, key); }
  function list(name, values) { return values.split(/[,|]/).map(function (v) { return name + '[]=' + v; }); }
  function tidy(text) {
    return text.toLowerCase().replace(/[.'’]/g, '').replace(/[\s,]*,[\s,]*/g, ',').replace(/\s+/g, ' ').replace(/^[ ,]+/, '').replace(/[ ,]+$/, '');
  }
  function zipParams(zips) { return ['ccz=zipcode'].concat(list('zipcode', zips)); }
  function lookup(key) {
    if (has(COUNTIES, key)) return ['ccz=county'].concat(list('county', COUNTIES[key]));
    if (has(ZIPS, key)) return zipParams(ZIPS[key]);
    if (has(CITIES, key)) return ['ccz=city'].concat(list('city', CITIES[key]));
    return null;
  }
  function spelled(key) { // "s ozone park" -> "south ozone park"
    return key.split(' ').map(function (w) { return has(SHORT, w) ? SHORT[w] : w; }).join(' ');
  }
  function named(text) { return lookup(text) || lookup(spelled(text)); }
  function place(text) { // area codes for "Astoria", "S. Ozone Park, NY", "Inwood, Manhattan"
    var key = tidy(text.replace(/-/g, ' '));
    for (var i = 0; i < 4 && key; i++) {
      var found = named(key.replace(/,/g, ' '));
      if (found) return found;
      var region = key.match(REGION);
      if (region) {
        var rest = key.slice(0, region.index), within = rest + ', ' + region[1].replace('the ', '');
        if (has(ZIPS, within)) return zipParams(ZIPS[within]);
        if (!has(CITY_BOROUGHS, region[1])) return named(rest);
        if (has(ZIPS, rest) || has(ZIPS, spelled(rest))) return zipParams(ZIPS[has(ZIPS, rest) ? rest : spelled(rest)]);
        return null;
      }
      if (!STATE.test(key)) return null;
      key = key.replace(STATE, '');
    }
    return null;
  }
  function inBorough(text) { // "Astoria, Brooklyn": not a place we know, so show the borough that was named
    var key = tidy(text.replace(/-/g, ' '));
    while (STATE.test(key)) key = key.replace(STATE, '');
    var region = key.match(REGION);
    return region ? lookup(region[1]) : null;
  }
  function isType(words, i) { return STREET.test(words[i] || '') && !(words[i] === 'st' && SAINT.test(words[i + 1] || '')); }
  // After "Main St and ..." a bare name is usually the cross street ("Fulton St and Bedford"), so only these count as
  // the neighborhood. Anything else searches the whole street: too many homes is better than the wrong town.
  var NOT_A_STREET = /^(?:queens|brooklyn|(?:the )?bronx|manhattan|staten island|flushing|(?:south )?richmond hill|(?:south )?ozone park|forest hills|rego park|howard beach|kew gardens(?: hills)?|elmhurst|east elmhurst|jackson heights|queens village|st albans|middle village|glendale|long island city|whitestone|fresh meadows|jamaica (?:estates|hills)|rockaway park|far rockaway|cambria heights|laurelton|springfield gardens|bellerose|douglaston|briarwood|floral park|new hyde park|garden city|franklin square|valley stream|lynbrook)$/;
// What people add around the place; the search has no box for these. Every repeat is bounded, so odd input stays fast.
  var WITH_FEATURE = /\b(?:with|w\/) *(?:(?:and|&|an?|\d{1,2}|one|two|car|big|large|nice|private|finished|full|in|unit) +){0,6}(?:garages?|parking|pool|driveway|terrace|balcony|basement|yard|backyard|garden(?! city)|views?|doorman|elevator|washer|dryer|laundry|fireplace|deck|patio)\b(?:(?: *, *| +and +| *& *)(?:an? +)?(?:garages?|parking|pool|driveway|terrace|balcony|basement|yard|backyard|garden(?! city)|views?|doorman|elevator|washer|dryer|laundry|fireplace|deck|patio)\b){0,6}/gi;
  var PRICE = /\b(?:under|below|over|above|up to|less than|max|around|about) +(?:\$ ?\d[\d,.]{0,12}|(?:\d{6,12}|\d{1,3}(?:,\d{3}){1,3})|(?!\d{5}(?!\d))\d[\d.]{0,6}(?= ?[km]))(?: ?(?:k|m|mil|million|thousand)\b)?/gi;
  function standsAlone(words, i) { // "Broadway", "Avenue U" (but "Liberty Ave a nice house" is Liberty Ave)
    if (words[i] === 'broadway') return true;
    var before = words[i - 1];
    return /^ave(?:nue)?$/.test(words[i] || '') && /^[a-z]$/.test(words[i + 1] || '') && (!before || before === ',' || /^\d[\d-]*[a-z]?$/.test(before) || FILLER.test(before));
  }
  function core(text) { // "3 bedroom house for sale in Franklin Square" -> "franklin square"
    var words = tidy(text).replace(/,/g, ' , ').split(/ +/);
    while (words.length > 1 && !named(words.slice(0, 2).join(' ').replace(/-/g, ' ')) && !(words[0] === 'home' && isType(words, 1) && !isType(words, 2)) && (words[0] === ',' || FILLER.test(words[0]) || (/^\d{1,2}$/.test(words[0]) && FILLER.test(words[1])))) words.shift();
    var size = /^(?:bedrooms?|beds?|br|bd|baths?|ba|family|families|units?)$/, last;
    while (words.length > 1 && FILLER.test(words[words.length - 1]) && !standsAlone(words, words.length - 2) && !/^places?$/.test(words[words.length - 1])) {
      last = words.pop();
      if (size.test(last) && words.length > 1 && /^\d{1,2}$/.test(words[words.length - 1])) words.pop(); // "Queens, Nassau 3 bedroom"
    }
    return words.join(' ').replace(/ , /g, ',');
  }
  function counties(text) { // "Queens, Nassau", "Queens, Nassau, and Suffolk, NY"
    var key = core(text.replace(/-/g, ' '));
    key = key.replace(/\b(?:county|counties|ny|nyc|new york(?: city)?)\b/g, ' ').replace(/[,&\/+;]|\b(?:and|or|the)\b/g, ' ').replace(/ +/g, ' ').trim();
    key = key.replace(/\blong island\b/, /nassau|suffolk/.test(key) ? '' : 'nassau suffolk').replace(/ +/g, ' ').trim(); // "Nassau, Long Island" is Nassau
    key = key.replace(/staten island/g, 'staten_island');
    if (!/^(?:queens|brooklyn|nassau|suffolk|bronx|manhattan|staten_island)(?: (?:queens|brooklyn|nassau|suffolk|bronx|manhattan|staten_island))+$/.test(key)) return null;
    return together(key.split(' ').map(function (k) { return lookup(k.replace('_', ' ')); }));
  }
  function together(found) { // one search for several areas, or [] when the tool cannot mix them ("Queens, Bronx")
    if (found.some(function (f) { return !f || f[0] !== found[0][0]; })) return [];
    return [found[0][0]].concat(found.reduce(function (all, f) { return all.concat(f.slice(1)); }, []).filter(function (v, i, all) { return all.indexOf(v) === i; }));
  }
  function afterCorner(name, after) { // the area after a cross street: "and Roosevelt Ave, Flushing" -> "flushing"
    var corner = after.match(/^(?:and|&|at|\/) +(.+)$/);
    if (!corner) return after;
    var typed = corner[1].match(/^(?:[^, ]+ +)+?(?:st|street|ave?|avenue|rd|road|blvd|boulevard|pl|place|pkwy|parkway|tpke|turnpike|dr|drive|ln|lane|hwy|highway|expy|expressway)\b(.*)$/);
    if (typed) return typed[1].replace(/, *(?:new york(?: city)?|nyc?) *(?=,|$)/g, ''); // the state, not Manhattan
    var zip = corner[1].match(/\b\d{5}\b/);
    if (zip) return zip[0];
    var parts = corner[1].split(/ *, */), words = parts[0].replace(STATE, '').split(' ');
    for (var i = 0; i < words.length; i++) {
      var town = spelled(words.slice(i).join(' '));
      var flushingAve = i === 0 && town === 'flushing' && /(?:^broadway| ave?| avenue)$/.test(name); // "Bedford Ave and Flushing"
      if (i > 0 && /^(?:new|north|south|east|west|[nsew])$/.test(words[i - 1])) continue; // "South Floral Park" is not Floral Park
      if (NOT_A_STREET.test(town) && !flushingAve) return town;
      if (i > 0 && !place(parts[0]) && place(town)) return town; // "and Broadway Astoria", "and 179th Jamaica"
    }
    return parts.slice(1).filter(function (part) { return !/^(?:new york(?: city)?|nyc?|usa?)$/.test(part); }).join(', ');
  }
  function towns(text) { // "Ozone Park, Howard Beach": both, or [] when the tool cannot mix them
    var parts = text.split(/ *[,&\/+;] *| +(?:and|or) +/).map(core).filter(function (part) { return part && !STATE.test(' ' + part); });
    if (parts.length < 2 || parts.some(function (part) { return has(COUNTIES, part) || has(CITY_BOROUGHS, part) || !named(part); })) return null;
    return together(parts.map(named));
  }
  function several(text) { // "Queens and Brooklyn", "11416 / Astoria": all of them, when the tool can mix them
    var parts = text.split(/\s+(?:and|or)\s+|\s*[&\/+;]\s*/i);
    if (parts.length < 2) return null;
    return together(parts.map(areaOf));
  }
  function leadingPlace(text) { // "Ozone Park homes for sale" -> Ozone Park
    var words = tidy(text).replace(/[,-]/g, ' ').split(' ');
    for (var i = words.length - 1; i > 0; i--) {
      var found = place(words.slice(0, i).join(' '));
      if (found) return found;
    }
    return null;
  }
  function ordinal(n) { // the tool finds "106th St", not "106 St"
    var tens = n % 100, ones = n % 10;
    return n + (tens > 10 && tens < 14 ? 'th' : ones === 1 ? 'st' : ones === 2 ? 'nd' : ones === 3 ? 'rd' : 'th');
  }
  function trailingPlace(text) { // "3 bedroom Ozone Park" -> Ozone Park
    var words = tidy(text).replace(/[,-]/g, ' ').split(' ');
    for (var i = 1; i < words.length; i++) {
      var found = place(words.slice(i).join(' '));
      if (found) return found;
    }
    return null;
  }
  function street(text) { // { house, name, after } for "85-54 106th St Richmond Hill NY", or null
    var words = tidy(text.replace(/#\s*[\w-]*/g, ' ').replace(/ *& */g, ' & ').replace(/([a-z]) *\/ *(?=[a-z\d])/gi, '$1 / ')).replace(/,/g, ' , ').split(/ +/);
    var start = 0;
    if (/^(?:apt|apartment|unit)$/.test(words[0])) start = words.indexOf(',') + 1;
    var type = words.findIndex(function (w, n) { return standsAlone(words, n) || (n > start && isType(words, n)); });
    for (var b = type - 1; b >= start; b--) if (BEFORE_STREET.test(words[b])) { start = b + 1; break; } // "house on Liberty Ave"
    while (type > start + 1 && FILLER.test(words[start]) && !/^\d/.test(words[start])) start++; // "corner house Liberty Ave"
    if (/^\d{1,3}$/.test(words[start] || '') && isType(words, start + 1) && !/^[a-z]$/.test(words[start + 2] || '') && !isType(words, start + 2)) { // "101 Ave"
      return { house: '', name: ordinal(+words[start]) + ' ' + words[start + 1], after: words.slice(start + 2).join(' ') };
    }
    var house = /^\d[\d-]*[a-z]?$/.test(words[start] || '') ? words[start++] : '';
    for (var i = start; i < words.length; i++) {
      if (words[i] === ',') return null;
      var alone = standsAlone(words, i);
      if (!alone && !(i > start && isType(words, i))) continue;
      var end = alone && words[i] !== 'broadway' ? i + 2 : i + 1;
      if (/^an? (?!(?:st|street)$)|\bwith\b/.test(words.slice(start, end).join(' '))) return null; // "a nice place", "condo with terrace"
      for (var n = start + (house ? 1 : 0); n < end - 1; n++) if (named(words.slice(n, end).join(' '))) return null; // "... Franklin Square" is a town
      var name = words.slice(start, end).join(' ');
      var way = /^(?:north|south|east|west|[nsew])$/.test(words[end] || '') && (words[end + 1] === undefined || words[end + 1] === ',' || /^park (?:lane|ln)$/.test(name)); // "Park Lane South, Richmond Hill"
      return { house: house, name: name, after: words.slice(way ? end + 1 : end).join(' ') };
    }
    if (house && /^\d+(?:st|nd|rd|th)$/.test(words[start] || '')) return { house: house, name: words[start], after: words.slice(start + 1).join(' ') };
    return null;
  }
  function areaOf(text) {
    var zips = text.match(/\b\d{5}\b/g);
    return zips ? zipParams(zips.join(',')) : place(text);
  }
  function addressUrl(found, mode) {
    // Listings store Queens house numbers both as 85-54 and 8554, and the tool only matches the exact spelling.
    // So a number that could be either searches its whole street; a short one ("123 Main St") is searched as typed.
    var exact = found.house && !/-|\d{4}/.test(found.house);
    var after = afterCorner(found.name, found.after);
    var area = areaOf(after) || inBorough(' ' + after) || trailingPlace('x ' + after);
    if (!area && found.house.indexOf('-') > 0) area = lookup('queens');
    var name = found.name.replace(/(^| )(\d{1,3})(?= [a-z]+$)/, function (all, gap, n) { return gap + ordinal(+n); }).replace(/^ave? (?=[a-z]$)/, 'avenue ')
      .replace(/^(north|south|east|west) (?!end )(?=broadway$|\S+ \S)/, function (all, way) { return way[0] + ' '; }) // listings mostly write "E 45th St"
      .replace(/ ([a-z]+)$/, function (all, type) { return has(SHARED, type) ? ' ' + SHARED[type] : all; });
    return BASE + '?aw_address=' + encodeURIComponent(exact ? found.house + ' ' + name : name) +
      (area ? '&' + area.join('&') : '') + (found.house || !has(TYPES, mode) ? '' : '&' + TYPES[mode].join('&')); // one address: show it whatever its type
  }
  function url(input, mode) {
    var text = String(input || '').slice(0, 120).replace(/[\ud800-\udfff]/g, '').trim();
    var extra = (TYPES[mode] || []).concat(['a_propStatus[]=Active', 'srt=newest']);
    if (!text) return mode === 'rent' ? BASE + '?' + extra.join('&') : MAP;
    var mls = text.replace(/[.\s]/g, '').match(/^(?:onekey)?(?:mls)?(?:id|no|number)?[#:]*(?:key)?(\d{6,8})$/i);
    if (mls) return BASE + '?csv_listingID=' + mls[1];
    var want = core((text.replace(WITH_FEATURE, ' ').replace(PRICE, ' ').trim() || text).replace(/^(?:apt|apartment|unit)\s*#?(?:[\w-]+\s*,\s*|(?:\d+[a-z]?|[a-z])\s+(?=\d))/i, '')), zip = want.match(/^(.+?)[ ,]+(\d{5})(?:-\d{4})?$/);
    var group = counties(text) || counties(want);
    if (group && !group.length) return ADVANCED;
    var area = group || place(text) || place(want) || (zip && place(zip[1]) ? zipParams(zip[2]) : null);
    var both = area ? null : towns(want) || several(want);
    if (both && both.length) area = both;
    var found = area ? null : street(want);
    if (found) return addressUrl(found, mode);
    if (!area && !both) {
      area = areaOf(want) || (ABOUT_HOMES.test(text.toLowerCase()) || inBorough(want) ? trailingPlace(want) || leadingPlace(want) : null) || inBorough(want);
    }
    return area ? BASE + '?' + area.concat(extra).join('&') : ADVANCED; // unknown place: let the visitor choose
  }
  var api = { url: url };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.GREHomeSearch = api;
})(typeof window !== 'undefined' ? window : this);
