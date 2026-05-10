const SOURCE_FILE_NAME = encodeURIComponent("Resumen Claude — Pretitulos.md");
const SOURCE_FILES = [`../${SOURCE_FILE_NAME}`, `./${SOURCE_FILE_NAME}`];
const STORAGE_KEY = "pretituloPlataformaProgress.v1";
const PROGRESS_API = "./api/progress";

let progressSaveTimer = null;

const state = {
  raw: "",
  topics: [],
  topicById: new Map(),
  headingToId: new Map(),
  cards: [],
  cases: [],
  realCards: [],
  filter: "all",
  query: "",
  currentCardId: null,
  currentCaseId: null,
  commissionCaseIds: [],
  cardFilters: {
    area: "all",
    type: "all",
    topic: "all",
  },
  oral: {
    topic: "M01",
    stepIndex: 0,
    showAnswer: false,
    running: false,
    startedAt: 0,
    elapsedMs: 0,
    timerId: null,
  },
  answerVisible: false,
  progress: loadProgress(),
  topicTrail: loadTopicTrail(),
  peekTopicId: null,
  peekWidth: Number(localStorage.getItem("pretituloPeekWidth")) || 0,
  sidebarCollapsed: localStorage.getItem("pretituloSidebarCollapsed") === "true",
  storage: {
    fileAvailable: false,
    lastSavedAt: "",
    message: "Memoria local del navegador",
  },
};

const el = {
  content: document.querySelector("#content"),
  topicList: document.querySelector("#topicList"),
  search: document.querySelector("#searchInput"),
  status: document.querySelector("#statusLine"),
  sidebarToggle: document.querySelector("#sidebarToggleBtn"),
  dueTopic: document.querySelector("#dueTopicBtn"),
  randomTopic: document.querySelector("#randomTopicBtn"),
  randomCard: document.querySelector("#randomCardBtn"),
};

const EXAM_BLUEPRINT = [
  { rank: 1, title: "Urologia quirurgica", mentions: 989, pages: 254, sources: 12, topics: ["P47", "P48", "P50", "P51", "P52", "P54", "P55", "P58"] },
  { rank: 2, title: "Patologia biliar", mentions: 888, pages: 198, sources: 12, topics: ["P10", "P11", "P12", "P13", "P17", "P29", "P35"] },
  { rank: 3, title: "Hernias", mentions: 538, pages: 140, sources: 12, topics: ["P09", "P06"] },
  { rank: 4, title: "Via aerea / anestesia / preoperatorio", mentions: 419, pages: 147, sources: 12, topics: ["P56", "P59", "P60", "P62", "P65"] },
  { rank: 5, title: "Shock, sepsis y anafilaxia", mentions: 363, pages: 117, sources: 11, topics: ["P40", "P61", "P64"] },
  { rank: 6, title: "Apendicitis aguda", mentions: 309, pages: 112, sources: 12, topics: ["P02", "P03", "P04", "P05"] },
  { rank: 7, title: "Obstruccion intestinal e ileo", mentions: 227, pages: 108, sources: 12, topics: ["P06", "P07", "P19"] },
  { rank: 8, title: "Diverticulitis", mentions: 214, pages: 99, sources: 12, topics: ["P08", "P20"] },
  { rank: 9, title: "Cancer colorrectal", mentions: 222, pages: 96, sources: 12, topics: ["P19", "P21"] },
  { rank: 10, title: "Trauma / ATLS", mentions: 186, pages: 94, sources: 12, topics: ["P41", "P42"] },
  { rank: 11, title: "Pancreatitis", mentions: 191, pages: 81, sources: 11, topics: ["P15"] },
  { rank: 12, title: "Antibioticos y profilaxis", mentions: 118, pages: 81, sources: 12, topics: ["Apx01", "P36", "P37", "P38", "P40"] },
  { rank: 13, title: "Cancer gastrico / SDA", mentions: 170, pages: 79, sources: 11, topics: ["P16", "P18"] },
  { rank: 14, title: "Piel, partes blandas y heridas", mentions: 137, pages: 74, sources: 12, topics: ["P36", "P37", "P38", "P44", "P45"] },
  { rank: 15, title: "Proctologia", mentions: 165, pages: 63, sources: 12, topics: ["P22", "P23", "P24", "P21"] },
  { rank: 16, title: "Cancer de mama", mentions: 161, pages: 0, sources: 0, topics: ["P30"] },
  { rank: 17, title: "Esofago / disfagia", mentions: 82, pages: 0, sources: 0, topics: ["P31", "P32"] },
  { rank: 18, title: "Vascular agudo", mentions: 67, pages: 0, sources: 0, topics: ["P25", "P26", "P27", "P28"] },
  { rank: 19, title: "Postoperatorio / sitio quirurgico", mentions: 54, pages: 0, sources: 0, topics: ["P43", "P40", "P38"] },
  { rank: 20, title: "Tiroides", mentions: 43, pages: 0, sources: 0, topics: ["P33", "P34"] },
];

const REAL_CASES = [
  {
    id: "real-fiebre-pod-cole",
    title: "Fiebre al dia siguiente de colecistectomia",
    source: "Pretitulos segun tema p.2-3",
    priority: "alta",
    topic: "M28",
    linkedTopics: ["P43", "P40", "P11", "P65", "P28"],
    stem: "Paciente operada de colecistectomia sin incidentes. Al dia siguiente en visita matinal tiene T 38 C, esta vestida para alta y la familia espera afuera.",
    mustAsk: ["Signos vitales y estabilidad", "Dolor, tos, disuria, diarrea, TVP/TEP, sintomas respiratorios y urinarios", "Protocolo operatorio, anestesia, vias, sondas, drenajes", "Focos de cabeza a pies: boca, pulmon, abdomen, heridas, perine, piernas, vias venosas"],
    mustSay: ["Ordenar por temporalidad y 5W", "No dar alta sin observar y reevaluar", "En primeras 24 h pensar infeccion previa, respuesta inflamatoria, atelectasia, flebitis, drogas/transfusion; no olvidar via venosa", "Si inestable o foco abdominal: labs, imagen dirigida y control de foco"],
    mistakes: ["No revisar brazos/via venosa", "Pedir TAC de entrada sin examen dirigido", "Olvidar hipertermia maligna como repregunta anestesica", "Dar de alta con fiebre no explicada"],
    repreguntas: ["Causas por 24 h, 48-72 h, >5 dias y >7 dias", "La TVP puede dar fiebre?", "Como diferencias atelectasia, neumonia, ITU, flebitis y coleccion?", "Que haces si tiene dolor HCD/hombro derecho?"],
  },
  {
    id: "real-disfagia-sepulveda",
    title: "Disfagia logica, ilogica y Zenker",
    source: "Pretitulos segun tema p.3-5",
    priority: "alta",
    topic: "M10",
    linkedTopics: ["P31", "P32", "P16"],
    stem: "Hombre de 60 anos fumador y alcoholico con disfagia alta progresiva de 11 meses, baja de peso y halitosis no fetida; luego mujer de 40 anos con disfagia ilogica episodica.",
    mustAsk: ["Logica vs ilogica", "Altura, progresion, baja de peso, odinofagia, regurgitacion, tos/aspiracion", "Tabaco/OH, ERGE/Barrett, causticos, acalasia", "Examen oral, palidez, adenopatias cervicales/supraclaviculares"],
    mustSay: ["Si sospechas Zenker, esofagograma antes de EDA por riesgo de perforacion", "Cancer esofago: EDA + biopsia, EUS, TAC TAP/PET", "Acalasia: EDA descarta pseudoacalasia, esofagograma pico de pajaro, manometria diagnostica", "Barrett: metaplasia intestinal y riesgo adenocarcinoma"],
    mistakes: ["Mandar EDA primero si el caso huele a Zenker", "No separar disfagia logica de ilogica", "Olvidar Siewert en union gastroesofagica", "Hablar de tratamiento sin etapificar"],
    repreguntas: ["Siewert I/II/III y para que sirve", "Factores de riesgo de adenocarcinoma vs escamoso", "Chicago en acalasia", "Tratamientos: dilatacion, Heller, POEM, botox"],
  },
  {
    id: "real-hda-aine",
    title: "Hematemesis en usuario de AINE",
    source: "Pretitulos segun tema p.5",
    priority: "alta",
    topic: "M18",
    linkedTopics: ["P16", "P14", "Apx01"],
    stem: "Hombre joven consulta por hematemesis tras semanas de AINE por esguince. Esta estable; en tacto rectal hay melena.",
    mustAsk: ["Estabilidad, cuantia, hematemesis/melena/sincope", "AINE, ASA, anticoagulantes, OH/cirrosis, H. pylori, ulcera previa", "Dolor epigastrico, baja de peso, signos DHC", "TR siempre"],
    mustSay: ["ABC, dos vias, hemograma, grupo/Rh, pruebas cruzadas, INR, BUN", "IBP EV, EDA precoz <24 h si estable; urgente si inestable", "Forrest define riesgo y terapia endoscopica", "Si variceal: terlipresina/somatostatina + ceftriaxona"],
    mistakes: ["Olvidar clasificar riesgo o justificar examenes", "No hacer TR", "No reanimar antes de EDA", "Confundir melena con rectorragia"],
    repreguntas: ["Forrest completo", "Fisiologia de melena", "Erradicacion H. pylori", "Cuando transfundir y cuando operar"],
  },
  {
    id: "real-cancer-gastrico-retencion",
    title: "Vomitos por cancer gastrico con retencion",
    source: "Pretitulos segun tema p.6-8",
    priority: "alta",
    topic: "M17",
    linkedTopics: ["P18", "P16", "Apx02"],
    stem: "Paciente de 50-65 anos con baja de peso, melena/anemia o vomitos persistentes por retencion. EDA muestra lesion gastrica, a veces anillo de sello.",
    mustAsk: ["Edad, baja de peso, saciedad precoz, melena, vomitos, tolerancia oral", "H. pylori, tabaco, OH, familia, cirugias", "Estabilidad, deshidratacion, electrolitos", "Virchow, Krukenberg, Sister Mary Joseph"],
    mustSay: ["Si retencion: NPO, SNG, hidratacion y corregir hipocloremia/hipokalemia/alcalosis", "EDA + biopsia, TAC TAP, laparoscopia etapificadora segun caso", "Borrmann y Lauren/anillo de sello", "Resecable: gastrectomia + D2; metastasico: paliativo, stent/derivativa, QT/RT"],
    mistakes: ["No preguntar signos vitales porque el examinador los dio rapido", "Olvidar sonda nasogastrica en retencion", "No distinguir tratamiento curativo de paliativo", "No mencionar GES cancer gastrico"],
    repreguntas: ["Borrmann II vs III", "Lauren intestinal/difuso", "Que es celula en anillo de sello", "Como lo presentas a comite oncologico"],
  },
  {
    id: "real-apendicitis-joven",
    title: "Dolor FID en mujer joven con examen pobre",
    source: "Pretitulos segun tema p.9-17",
    priority: "maxima",
    topic: "M07",
    linkedTopics: ["P02", "P03", "P04", "P05", "P47"],
    stem: "Mujer joven con dolor abdominal de 24 h que migra a FID, a veces sin fiebre ni signos claros; puede estar embarazada o sin imagen disponible.",
    mustAsk: ["FUR/beta-hCG, flujo, sangrado, actividad sexual", "Migracion, anorexia, vomito post dolor, fiebre", "Sintomas urinarios y colico renal", "Apendicectomia previa, cuadros previos, EII"],
    mustSay: ["Eco en mujer fertil/embarazo; TAC si adulto o duda; RNM en embarazo si eco no concluye", "ATB perioperatoria, NPO, fluidos, analgesia y apendicectomia", "Diferenciales gineco-urologicos y Meckel", "Si no imagen y alta sospecha: hospitalizar/observar, cirujano y eventual laparoscopia"],
    mistakes: ["Olvidar FUR", "No saber signos psoas/obturador/Rovsing/Blumberg", "Mandarla a casa sin red flags ni control", "No saber plastron/absceso/perforacion"],
    repreguntas: ["Alvarado/AIR", "Apendicitis negativa y laparoscopia diagnostica", "Hallazgos TAC", "Manejo de plastron y absceso"],
  },
  {
    id: "real-hernia-obstruccion",
    title: "Obstruccion por hernia complicada",
    source: "Pretitulos segun tema p.18-21",
    priority: "maxima",
    topic: "M03",
    linkedTopics: ["P06", "P09", "Apx01"],
    stem: "Hombre con dolor abdominal, vomitos y distension. Al examen aparece hernia inguinal o femoral irreductible.",
    mustAsk: ["Dolor, vomitos, gases/deposiciones, fiebre", "Cirugias previas, hernias, LUTS, constipacion, tos", "Signos de estrangulacion: piel, dolor continuo, sepsis, peritonismo", "Examinar todas las regiones herniarias"],
    mustSay: ["Obstruccion mecanica por hernia complicada hasta demostrar lo contrario", "NPO, SNG si vomitos/distension, fluidos, analgesia, labs, ATB si estrangulada/peritonitis", "Si clinica clara complicada: pabellon; TAC si duda y estable", "Anatomia directa/indirecta/femoral y Hesselbach"],
    mistakes: ["No mirar hernias en obstruccion", "Intentar reducir hernia estrangulada", "No explicar urgencia a familia", "No saber cuando evitar malla"],
    repreguntas: ["Triangulo de Hesselbach", "Femoral vs inguinal", "Lichtenstein vs laparoscopica", "Complicaciones de hernioplastia"],
  },
  {
    id: "real-biliar-ges",
    title: "Dolor HCD, GES y complicaciones biliares",
    source: "Temario analizado p.1; Pretitulos segun tema p.10+",
    priority: "maxima",
    topic: "M05",
    linkedTopics: ["P10", "P11", "P12", "P13", "P15", "P35", "Apx02"],
    stem: "Mujer de 35-53 anos con dolor HCD postprandial, eco con calculos o polipo; la comision cambia fiebre, ictericia o shock.",
    mustAsk: ["Duracion >6 h, fiebre, ictericia, coluria/acolia, vomitos", "Edad 35-49 para GES colelitiasis sintomatica", "Embarazo, inmunosupresion, pancreatitis", "Perfil hepatico y lipasa si corresponde"],
    mustSay: ["Colico biliar no lleva ATB; colecistitis si", "Eco inicial; ASGE para coledocolitiasis; ERCP urgente en colangitis", "Tokyo para colecistitis/colangitis", "Colecistectomia para prevenir complicaciones, no necesariamente para quitar todo dolor"],
    mistakes: ["Decir GES en >49 como si aplicara igual", "No distinguir colico, colecistitis, coledocolitiasis y colangitis", "Esperar colangioRM en shock septico", "Olvidar lipasa en dolor epigastrico/HCD"],
    repreguntas: ["ASGE", "Tokyo", "Mirizzi/Bouveret", "Polipo >10 mm", "Vesicula porcelana/escleroatrofica"],
  },
  {
    id: "real-urologia-urgente",
    title: "Urologia urgente: hematuria, RAO, litiasis infectada",
    source: "Temario analizado p.1; Pretitulos segun tema p.1+",
    priority: "maxima",
    topic: "M37",
    linkedTopics: ["P47", "P48", "P50", "P52", "P53", "P58"],
    stem: "Paciente con hematuria macroscopica, dolor lumbar tipo colico o globo vesical. La comision cambia fiebre, coagulos, monorreno o trauma.",
    mustAsk: ["Fiebre/sepsis, AKI, monorreno, embarazo", "Coagulos y retencion", "Tabaco, edad, hematuria total indolora", "Trauma uretral: sangre en meato, pelvis, prostata alta"],
    mustSay: ["Hematuria tumoral: cistoscopia + UroTAC; litiasis: PieloTAC sin contraste", "RAO: sonda Foley segura, alfa-bloqueo y vigilar diuresis postobstructiva", "Litiasis infectada: ATB + drenaje urgente JJ/nefr", "No forzar sonda si sospecha lesion uretral"],
    mistakes: ["Confundir UroTAC con PieloTAC", "Puncion suprapubica a ciegas en hemovejiga", "Resolver piedra en paciente septico", "Olvidar BCG/mitomicina y detrusor en RTU"],
    repreguntas: ["Bosniak", "D'Amico/Gleason/PI-RADS", "Post-RTU", "Indicaciones quirurgicas HBP", "BCG vs mitomicina"],
  },
  {
    id: "real-anestesia-via-aerea",
    title: "Estomago lleno, via aerea dificil y Cormack III",
    source: "Temario analizado p.2",
    priority: "maxima",
    topic: "M53",
    linkedTopics: ["P56", "P59", "P60", "P61", "P65", "Apx01"],
    stem: "Paciente de urgencia con estomago lleno o predictores de via aerea dificil; durante laringoscopia ves Cormack III.",
    mustAsk: ["Ayuno, aspiracion, alergias, ASA, METs, comorbilidades", "Mallampati, apertura oral, movilidad cervical, dientes, barba, cuello", "Plan de rescate antes de inducir", "Drogas y dosis segun estabilidad"],
    mustSay: ["Preoxigenar, aspiracion lista, SIR con etomidato/ketamina/propofol + succ o rocuronio", "Confirmar con capnografia", "Cormack III: optimizar, BURP, videolaringo, bougie, limitar intentos", "No intubo/no ventilo: cricotiroidotomia"],
    mistakes: ["No tener plan B-C-D", "No nombrar capnografia", "Ventilar agresivamente estomago lleno sin necesidad", "No saber dosis de succ/rocuronio"],
    repreguntas: ["ASA/METs", "Mallampati/LEMON", "Succinilcolina contraindicaciones", "Hipertermia maligna", "Anafilaxia intraoperatoria"],
  },
  {
    id: "real-shock-anafilaxia-last",
    title: "Shock perioperatorio: anafilaxia, LAST o sepsis",
    source: "Temario analizado p.2",
    priority: "alta",
    topic: "M49",
    linkedTopics: ["P40", "P61", "P64", "P65", "Apx01"],
    stem: "Tras induccion o anestesia local el paciente cae en shock, broncoespasmo, rash o convulsiona.",
    mustAsk: ["Contexto temporal: induccion, ATB, latex, BNM, anestesico local", "Via aerea, ventilacion, perfusion, ritmo", "Dosis administradas", "Antecedentes alergicos y anestesicos"],
    mustSay: ["Anafilaxia: suspender gatillante, O2 100%, fluidos, adrenalina EV titulada intraop o IM si no monitorizado", "LAST: detener AL, benzodiacepina e intralipid", "PCR: ACLS y H/T", "Hipertermia maligna: EtCO2, rigidez, dantroleno"],
    mistakes: ["Adrenalina tardia en anafilaxia", "Olvidar Intralipid en LAST", "Esperar fiebre para sospechar hipertermia maligna", "No pedir ayuda"],
    repreguntas: ["Dosis adrenalina", "Dosis Intralipid", "Gatillantes de hipertermia maligna", "Triptasa", "Adrenalina en PCR"],
  },
  {
    id: "real-trauma-neumotorax",
    title: "Trauma con neumotorax a tension",
    source: "Temario analizado p.3",
    priority: "alta",
    topic: "M19",
    linkedTopics: ["P41", "P42", "Apx01"],
    stem: "Politrauma o herida toracica con disnea, hipotension y murmullo abolido unilateral.",
    mustAsk: ["ABCDE y mecanismo", "Via aerea con control cervical", "Ventilacion, saturacion, asimetria, yugulares", "Hemorragia y pelvis"],
    mustSay: ["Neumotorax a tension es diagnostico clinico: no esperar Rx", "Descompresion inmediata y luego pleurostomia", "eFAST/Rx/TAC solo segun estabilidad", "Protocolo transfusion masiva si shock hemorragico"],
    mistakes: ["Mandar a TAC inestable", "Pedir Rx antes de descomprimir tension", "No controlar hipotermia", "No reevaluar ABCDE"],
    repreguntas: ["Sitio de pleurostomia", "Lesiones letales toracicas", "Indicaciones laparotomia", "TXA y transfusion masiva"],
  },
  {
    id: "real-colon-obstruccion",
    title: "Cancer colorrectal obstructivo o sangrante",
    source: "Temario analizado p.3",
    priority: "alta",
    topic: "M15",
    linkedTopics: ["P19", "P21", "P06", "P07", "Apx02"],
    stem: "Paciente mayor con anemia, cambio de habito intestinal, baja de peso o obstruccion baja.",
    mustAsk: ["Alarma: rectorragia, anemia, baja peso, cambio habito", "Antecedentes familiares, tamizaje, EII", "Obstruccion/perforacion/sangrado", "Estado general y metastasis"],
    mustSay: ["Colonoscopia + biopsia, CEA, TAC TAP; RM pelvis si recto", "Urgencia obstructiva: depende de estabilidad y lado", "Hartmann/stent/ostomia/reseccion segun caso", "GES colorrectal"],
    mistakes: ["Atribuir rectorragia a hemorroides sin edad/alarma", "No etapificar antes de plan electivo", "No diferenciar colon de recto", "No manejar obstruccion como urgencia"],
    repreguntas: ["Margenes y linfadenectomia", "Neoadyuvancia recto", "Ostomia sana vs isquemica", "Volvulo sigmoideo"],
  },
  {
    id: "real-pancreatitis-torsion",
    title: "Pancreatitis aguda y giro a torsion testicular",
    source: "Pretitulos segun tema p.1; temario analizado p.3",
    priority: "alta",
    topic: "M14",
    linkedTopics: ["P15", "P10", "P12", "P13", "P55"],
    stem: "Paciente con dolor epigastrico irradiado a dorso, vomitos y antecedente biliar u OH; en otra vuelta la comision pregunta torsion testicular como urgencia urologica.",
    mustAsk: ["Dolor tipico, inicio, vomitos, fiebre, ictericia", "OH, litiasis, hipertrigliceridemia, farmacos", "Falla organica: PA, diuresis, SatO2, compromiso mental", "En dolor testicular: inicio brusco, nausea, reflejo cremasterico"],
    mustSay: ["Pancreatitis: 2 de 3 criterios; buscar etiologia biliar", "Manejo: fluidos, analgesia, nutricion enteral precoz; no ATB profilacticos", "TAC a las 72 h si grave o mala evolucion", "Torsion: exploracion quirurgica inmediata si alta sospecha"],
    mistakes: ["Operar Balthazar E esteril", "Dar antibioticos por rutina", "Pedir TAC precoz a todos", "Esperar eco si torsion clinica clara"],
    repreguntas: ["Atlanta/Marshall/Ranson/Balthazar", "ERCP en pancreatitis biliar con colangitis", "Colecistectomia en pancreatitis leve", "Ventana de salvataje testicular"],
  },
  {
    id: "real-diverticulitis-fii",
    title: "Dolor FII febril: diverticulitis complicada o no",
    source: "Temario analizado p.3",
    priority: "alta",
    topic: "M02",
    linkedTopics: ["P08", "P20", "P21", "P19"],
    stem: "Adulto con dolor FII/hipogastrio, fiebre y alteracion del transito; la comision agrega absceso, peritonitis o sangrado.",
    mustAsk: ["Fiebre, peritonismo, vomitos, obstruccion, sangrado", "Episodios previos, colonoscopia previa, inmunosupresion", "Edad, baja de peso, anemia, cambio de habito", "Dolor urinario/ginecologico si aplica"],
    mustSay: ["TAC abdomen/pelvis con contraste si posible", "No colonoscopia en fase aguda; programarla despues segun riesgo", "Hinchey: absceso, peritonitis purulenta/fecaloidea", "Manejo segun estabilidad: ambulatorio, hospital, drenaje, Hartmann/reseccion"],
    mistakes: ["No descartar cancer de colon", "Colonoscopia en crisis aguda", "No drenar absceso grande accesible", "No operar peritonitis difusa"],
    repreguntas: ["Hinchey", "Antibioticos ambulatorios vs hospital", "Cuando colonoscopia posterior", "Diferencial con colitis isquemica"],
  },
  {
    id: "real-mama-birads",
    title: "Nodulo mamario BIRADS 4-5",
    source: "Temario analizado: cancer de mama alta rentabilidad",
    priority: "alta",
    topic: "M04",
    linkedTopics: ["P30", "Apx02"],
    stem: "Mujer con nodulo palpable o mamografia/ecografia BIRADS 4 con microcalcificaciones o lesion espiculada.",
    mustAsk: ["Edad, menarquia/menopausia, paridad, lactancia, TRH/ACO", "BRCA, mama/ovario familiar, RT toracica", "Descarga sanguinolenta, retraccion, piel naranja, masa axilar", "Tiempo y crecimiento"],
    mustSay: ["Examen mamario completo bilateral + axila/supraclavicular", "Mamografia + eco; BIRADS 4A/B/C se biopsian", "Core ecoguiada si visible; estereotaxica/BED si microcalcificaciones", "Si cancer: receptores, HER2/Ki67, etapificacion y GES"],
    mistakes: ["PAF como estudio principal de masa solida sospechosa", "Controlar BIRADS 4 como si fuera BIRADS 3", "No examinar axila", "Olvidar Paget/inflamatorio"],
    repreguntas: ["Subtipos moleculares", "HER2 IHQ/FISH", "Ganglio centinela", "Plazos GES"],
  },
  {
    id: "real-tiroides-masa-cervical",
    title: "Masa cervical y nodulo tiroideo",
    source: "Pretitulos segun tema p.1; temario analizado: tiroides",
    priority: "alta",
    topic: "M11",
    linkedTopics: ["P33", "P34", "Apx03", "Apx02"],
    stem: "Paciente con masa cervical anterior que se mueve con la deglucion o masa lateral dura en adulto fumador.",
    mustAsk: ["Crecimiento, dolor, compresion, disfonia, disfagia", "RT cervical infancia, familia, MEN2, sintomas B", "Tabaco/OH/VPH si masa lateral", "Hipo/hipertiroidismo"],
    mustSay: ["Central tiroidea: TSH + eco TIRADS; PAF segun umbral", "Lateral fija >40 anos: cancer ORL hasta demostrar lo contrario", "Bethesda IV/V/VI quirurgico", "Evitar contraste yodado innecesario si posible I-131"],
    mistakes: ["Mandar TAC con contraste a todo nodulo tiroideo", "No abrir boca/faringe ni buscar ORL", "No saber TIRADS/Bethesda", "No reconocer hematoma post-tiroidectomia"],
    repreguntas: ["TIRADS y umbrales PAF", "Bethesda", "Complicaciones post-tiroidectomia", "Tiroglobulina/calcitonina"],
  },
  {
    id: "real-proctologia-dolor-anal",
    title: "Dolor anal: fluxion hemorroidal, fisura o absceso",
    source: "Pretitulos segun tema p.1; temario analizado p.4",
    priority: "alta",
    topic: "M06",
    linkedTopics: ["P22", "P23", "P24", "P21"],
    stem: "Paciente con dolor anal intenso, masa dolorosa, sangrado rojo o fiebre; a veces lo llaman fluxion hemorroidal.",
    mustAsk: ["Dolor con defecacion, sangrado, masa, fiebre, secrecion", "Constipacion, diarrea, EII, inmunosupresion, DM", "Edad, anemia, baja de peso", "Tratamientos previos"],
    mustSay: ["Examen anorrectal respetuoso; inspeccion primero", "Hemorroide trombosada <72 h: excision si muy dolorosa", "Fisura: fibra, banos, analgesia, diltiazem/nitro; lateral interna si refractaria", "Absceso: drenaje; ATB no reemplaza drenaje"],
    mistakes: ["Atribuir rectorragia a hemorroides sin buscar alarma", "Dar solo ATB en absceso", "Hacer tacto brutal en dolor extremo", "No pensar Crohn/fistula"],
    repreguntas: ["Clasificacion hemorroides internas", "Fisura cronica", "Absceso interesfinterico/isquiorrectal", "Indicaciones colonoscopia"],
  },
  {
    id: "real-piel-fasceitis-heridas",
    title: "Piel, heridas, mordeduras y fasceitis",
    source: "Temario analizado p.4",
    priority: "alta",
    topic: "M33",
    linkedTopics: ["P36", "P37", "P38", "P44", "P45", "Apx01"],
    stem: "Dolor desproporcionado en piel, herida infectada, mordedura o panadizo. Puede ser celulitis simple o fasceitis/Fournier.",
    mustAsk: ["Tiempo, dolor desproporcionado, fiebre, progresion, secrecion", "DM, inmunosupresion, trauma, mordedura, agua/tierra", "Vacunas tetano/rabia, animal observable", "Funcion neurovascular distal en mano"],
    mustSay: ["Absceso se drena; fasceitis se opera sin esperar imagen", "ATB amplio en fasceitis: pip-tazo + clinda + vanco", "Mordedura: irrigar, amoxi/clav, tetano/rabia segun riesgo", "Tenosinovitis: signos Kanavel y urgencia"],
    mistakes: ["Usar LRINEC para descartar fasceitis", "Cerrar primariamente mordedura de alto riesgo sin criterio", "No revisar vacunas", "No elevar/inmovilizar mano"],
    repreguntas: ["Kanavel", "Tetano", "Rabia", "Fournier", "Quemado y Parkland"],
  },
  {
    id: "real-vascular-agudo",
    title: "Isquemia aguda, claudicacion o TEP perioperatorio",
    source: "Temario analizado: vascular agudo",
    priority: "media-alta",
    topic: "M23",
    linkedTopics: ["P25", "P26", "P27", "P28", "Apx01"],
    stem: "Paciente con pierna dolorosa y fria, claudicacion severa, dolor abdominal desproporcionado en FA o disnea postoperatoria con pierna hinchada.",
    mustAsk: ["6P en extremidad", "FA/TACO, tabaco, DM, HTA, cirugia reciente", "Dolor reposo, heridas, distancia marcha", "Disnea, dolor pleuritico, hemoptisis, shock"],
    mustSay: ["Isquemia aguda: heparina EV inmediata y vascular", "No retrasar revascularizacion si amenaza", "Isquemia mesenterica: angioTAC, heparina, ATB, cirugia si peritonitis", "TEP: estabilidad manda; trombolisis si masivo"],
    mistakes: ["Esperar imagen con deficit motor", "No anticoagular si no contraindicado", "No sospechar isquemia mesenterica con lactato normal", "No estratificar TEP por estabilidad"],
    repreguntas: ["Rutherford/Fontaine", "Wells", "Dosis HNF", "Trombolisis TEP"],
  },
  {
    id: "real-preanestesia-neuroaxial-dolor",
    title: "Preanestesia, neuroaxial y dolor postoperatorio",
    source: "Temario analizado p.2; Pretitulos segun tema p.1",
    priority: "alta",
    topic: "M47",
    linkedTopics: ["P59", "P62", "P63", "Apx01"],
    stem: "Paciente con comorbilidades va a cirugia electiva o urgente; preguntan ASA, examenes, anticoagulantes para neuroaxial y analgesia multimodal.",
    mustAsk: ["ASA, METs, cardiopulmonar, alergias, anestesias previas", "Farmacos: anticoagulantes, antiagregantes, IECA, beta bloqueador", "Ayuno, via aerea, dientes, consentimiento", "Dolor esperado y riesgo respiratorio/renal"],
    mustSay: ["Examenes dirigidos, no rutina ciega", "Neuroaxial contraindicada en coagulopatia, infeccion sitio, rechazo, shock/hipovolemia severa", "HBPM/clopidogrel/DOAC segun ventana segura", "Analgesia multimodal con dosis y ajustes"],
    mistakes: ["Pedir eco/stress a todos", "No preguntar anticoagulantes antes de raqui", "No tener plan para hipotension neuroaxial", "Dar AINE en ERC/ulcera/TACO"],
    repreguntas: ["ASA I-V", "4 METs", "Cefazolina profilaxis", "Morfina/ketorolaco/paracetamol dosis"],
  },
  {
    id: "real-testiculo-prostata-renal",
    title: "Testiculo, prostata y masa renal",
    source: "Temario analizado p.1; pretitulos urologia",
    priority: "media-alta",
    topic: "M41",
    linkedTopics: ["P54", "P55", "P49", "P51", "P58"],
    stem: "Masa testicular indolora, dolor testicular agudo, PSA elevado o quiste/masa renal incidental.",
    mustAsk: ["Dolor brusco vs masa indolora", "Criptorquidia, infertilidad, trauma, ITS", "PSA: ITU, eyaculacion, instrumentacion, tacto rectal", "Hematuria, dolor, baja peso, funcion renal"],
    mustSay: ["Masa testicular: eco + AFP/bHCG/LDH y orquiectomia inguinal; no biopsia escrotal", "Torsion: exploracion urgente si alta sospecha", "PSA: repetir/descartar confusores, RNM PI-RADS y biopsia dirigida", "Bosniak I/II/IIF/III/IV y TAC/RNM con contraste"],
    mistakes: ["Biopsia transescrotal", "Esperar Doppler en torsion clara", "Indicar biopsia prostatica a ciegas sin estratificar", "No distinguir quiste Bosniak de masa solida"],
    repreguntas: ["Gleason/ISUP/D'Amico", "Marcadores tumor testicular", "Seminoma vs no seminoma", "Nefrectomia parcial vs radical"],
  },
  {
    id: "real-periampular-ictericia-indolora",
    title: "Ictericia indolora y tumor periampular",
    source: "Pretitulos segun tema; temario biliar",
    priority: "media-alta",
    topic: "M29",
    linkedTopics: ["P29", "P12", "P13", "P17", "Apx02"],
    stem: "Paciente con ictericia progresiva indolora, coluria/acolia, prurito, baja de peso y vesicula palpable.",
    mustAsk: ["Dolor vs indoloro, fiebre, baja peso, prurito", "Coluria/acolia, diarrea grasa, DM nueva", "Tabaco, pancreatitis cronica, cancer familiar", "Signos de colangitis y sepsis"],
    mustSay: ["Courvoisier sugiere obstruccion maligna distal", "Eco inicial; TAC pancreas/trifasico y colangioRM/EUS segun caso", "Whipple si resecable; stent biliar si paliativo o puente", "Si colangitis: drenaje urgente, no esperar estudio perfecto"],
    mistakes: ["Tratar como coledocolitiasis sin considerar cancer", "No evaluar resecabilidad", "Retrasar drenaje en sepsis", "Olvidar cancer vesicula/Klatskin"],
    repreguntas: ["Tumor periampular", "Whipple", "Mirizzi vs cancer", "Marcadores y etapificacion"],
  },
];

const REAL_EXAM_CARDS = [
  {
    topic: "P02",
    area: "Cirugia",
    tags: ["FID", "apendicitis", "anatomia"],
    question: "Dolor en FID: como defiendes apendicitis desde anamnesis hasta pabellon, incluyendo diferenciales que bajan puntos si se omiten?",
    answer: "Parte por estabilidad y embarazo/FUR. Describe dolor periumbilical que migra a FID, anorexia, nauseas, fiebre baja; examina McBurney, Blumberg, Rovsing, psoas, obturador, TR, genitales y hernias. Pide hemograma/PCR, beta-hCG y OC; eco si mujer fertil/embarazo/joven, TAC con contraste en adulto o duda. Manejo: NPO, fluidos, analgesia, cefazolina o ceftriaxona + metronidazol, apendicectomia laparoscopica. Diferenciales: ginecologico, colico renal, Crohn, Meckel, adenitis, apendagitis.",
  },
  {
    topic: "P02",
    area: "Cirugia",
    tags: ["Alvarado", "complicada"],
    question: "Que clasificaciones y escenarios de apendicitis suelen repreguntar?",
    answer: "Alvarado/AIR como apoyo, no reemplazan juicio clinico. Complicada: perforacion, absceso, plastron, peritonitis. Plastron estable sin sepsis puede manejarse con antibioticos, observacion y drenaje si absceso accesible; peritonitis difusa o sepsis va a pabellon. En embarazada: eco primero, RNM si duda; el apendice asciende.",
  },
  {
    topic: "P09",
    area: "Cirugia",
    tags: ["hernia", "anatomia"],
    question: "Hernia inguinal: anatomia que una comision espera que digas sin trabarte.",
    answer: "Canal inguinal: anillo profundo lateral a vasos epigastricos inferiores, anillo superficial en aponeurosis del oblicuo externo. Hernia indirecta pasa lateral a epigastricos por anillo profundo; directa es medial, por triangulo de Hesselbach. Hesselbach: borde lateral del recto, vasos epigastricos inferiores y ligamento inguinal. Femoral va bajo ligamento inguinal, medial a vena femoral; se complica mas.",
  },
  {
    topic: "P09",
    area: "Cirugia",
    tags: ["hernia", "manejo"],
    question: "Como cambias la conducta si la hernia esta reducida, incarcerada o estrangulada?",
    answer: "Reducible sintomatica: reparacion electiva, Lichtenstein o laparoscopica segun contexto. Incarcerada sin isquemia: evaluar reduccion manual prudente si no hay signos de estrangulacion, luego reparar. Estrangulada, piel comprometida, dolor intenso, peritonitis, fiebre, leucocitosis o obstruccion: NPO, fluidos, analgesia, antibioticos y pabellon urgente. Si hay reseccion intestinal o contaminacion, cuidado con uso de malla.",
  },
  {
    topic: "P10",
    area: "Cirugia",
    tags: ["GES", "biliar"],
    question: "Colelitiasis sintomatica: que detalle local puede darte puntos?",
    answer: "GES colelitiasis sintomatica entre 35 y 49 anos: colecistectomia laparoscopica garantizada. En colico biliar no complicado: dolor HCD/epigastrio postprandial, eco con calculos, labs usualmente normales; manejo analgesia y colecistectomia electiva. No dar antibioticos si no hay colecistitis/colangitis.",
  },
  {
    topic: "P11",
    area: "Cirugia",
    tags: ["colecistitis", "Tokyo"],
    question: "Colecistitis aguda: como la diagnosticas y como priorizas manejo?",
    answer: "Dolor HCD, fiebre, Murphy, leucocitosis/PCR; eco: pared engrosada, liquido perivesicular, calculo impactado, Murphy ecografico. Tokyo: grado I leve, II moderada, III con disfuncion organo. Manejo: NPO, fluidos, analgesia, ceftriaxona + metronidazol o pip-tazo si grave, colecistectomia laparoscopica precoz. Si alto riesgo o sepsis no operable: colecistostomia.",
  },
  {
    topic: "P12",
    area: "Cirugia",
    tags: ["ASGE", "coledocolitiasis"],
    question: "Ictericia obstructiva con sospecha de coledocolitiasis: como usas ASGE?",
    answer: "Alto riesgo si colangitis, calculo en colédoco en imagen, o bilirrubina >4 con dilatacion: CPRE terapeutica. Riesgo intermedio: colangioRM o EUS para confirmar. Bajo riesgo: colecistectomia con o sin colangiografia segun contexto. Siempre mirar patron colestasico, dilatacion via biliar y pancreatitis asociada.",
  },
  {
    topic: "P13",
    area: "Cirugia",
    tags: ["colangitis", "shock"],
    question: "Colangitis aguda: frase de manejo que debe salir automatica.",
    answer: "Es sepsis de origen biliar con obstruccion. No retrasar drenaje esperando colangioRM si el paciente esta grave. Reanimar con cristaloides, cultivos si no retrasan, antibioticos EV de amplio espectro, noradrenalina si shock, y drenaje biliar urgente preferentemente CPRE. Reynolds: fiebre, ictericia, dolor, hipotension y compromiso mental.",
  },
  {
    topic: "P15",
    area: "Cirugia",
    tags: ["pancreatitis", "clasificaciones"],
    question: "Pancreatitis aguda: que clasificaciones preguntan y que conductas NO debes decir?",
    answer: "Atlanta revisada: leve, moderadamente severa y severa por falla organica/complicaciones. Marshall para falla organica, Ranson como pronostico clasico, Balthazar/CTSI en TAC. No dar antibioticos profilacticos por necrosis esteril, no pedir TAC precoz de rutina si evoluciona bien, no operar colecciones esteriles solo por Balthazar E. Manejo inicial: fluidos, analgesia, nutricion enteral precoz y tratar causa biliar.",
  },
  {
    topic: "P16",
    area: "Cirugia",
    tags: ["HDA", "Forrest"],
    question: "Hemorragia digestiva alta: como la manejas con Forrest?",
    answer: "Primero ABC, 2 vias gruesas, cristaloides moderados, grupo/Rh, pruebas cruzadas, Hb, INR, plaquetas, transfundir si Hb <7 o <8 con cardiopatia/shock. IBP EV y EDA precoz tras estabilizar. Forrest Ia/Ib/IIa/IIb: alto riesgo, terapia endoscopica e IBP alta dosis. IIc/III: bajo riesgo. Si sospecha variceal: ceftriaxona + terlipresina/somatostatina y EDA urgente.",
  },
  {
    topic: "P18",
    area: "Cirugia",
    tags: ["cancer gastrico", "retencion"],
    question: "Cancer gastrico con vomitos de retencion: que esperarian escuchar?",
    answer: "Pensar obstruccion de salida gastrica por tumor distal. Manejo inicial: NPO, sonda nasogastrica para descompresion, hidratacion y correccion de hipocloremia/hipokalemia/alcalosis metabolica, nutricion, EDA con biopsia. Etapificar con TAC TAP, evaluar resecabilidad. Si resecable: gastrectomia subtotal/total con linfadenectomia D2 segun ubicacion; si irresecable: stent o gastro-yeyunostomia paliativa.",
  },
  {
    topic: "P18",
    area: "Cirugia",
    tags: ["Borrmann", "Lauren"],
    question: "Cancer gastrico: clasificaciones clasicas que pueden preguntar en oral.",
    answer: "Borrmann avanzado: I polipoideo, II ulcerado delimitado, III ulceroinfiltrante, IV infiltrante difuso/linitis plastica. Lauren: intestinal versus difuso; difuso incluye celulas en anillo de sello y peor pronostico. GES cancer gastrico: confirmacion y tratamiento con plazos, especialmente en mayores de 40 con sospecha.",
  },
  {
    topic: "P19",
    area: "Cirugia",
    tags: ["colon", "ostomia"],
    question: "Cancer colorrectal obstructivo: como decides entre resecacion primaria, Hartmann o ostomia?",
    answer: "Depende de estabilidad, peritonitis, localizacion, contaminacion, comorbilidad y experiencia. Colon derecho obstructivo suele ir a hemicolectomia derecha con anastomosis si estable. Colon izquierdo complicado puede requerir Hartmann si peritonitis/inestable/alto riesgo; stent como puente en seleccionados. Siempre etapificar con colonoscopia/biopsia, TAC TAP y CEA cuando no es urgencia.",
  },
  {
    topic: "P07",
    area: "Cirugia",
    tags: ["volvulo", "grano de cafe"],
    question: "Volvulo sigmoideo: que haces si esta estable versus con peritonitis?",
    answer: "Rx puede mostrar grano de cafe; TAC ayuda si duda/complicacion. Si estable sin peritonitis ni isquemia: descompresion endoscopica con rectosigmoidoscopia y sonda rectal, luego cirugia electiva por alta recurrencia. Si peritonitis, perforacion, isquemia o fracaso endoscopico: laparotomia urgente, reseccion, Hartmann si contaminado/inestable.",
  },
  {
    topic: "P21",
    area: "Cirugia",
    tags: ["HDB", "diverticular"],
    question: "Hemorragia digestiva baja masiva: enfoque de comision.",
    answer: "ABC, cuantificar shock, dos vias, labs, grupo y pruebas cruzadas. Si inestable con rectorragia masiva, considerar HDA y hacer EDA si corresponde. Colonoscopia tras preparacion si estable; angioTAC si sangrado activo significativo o inestable para localizar y embolizar. Causas: diverticular, angiodisplasia, cancer, colitis isquemica, hemorroides si leve.",
  },
  {
    topic: "P22",
    area: "Cirugia",
    tags: ["proctologia"],
    question: "Dolor anal intenso: diferencia hemorroide trombosada, fisura y absceso.",
    answer: "Hemorroide externa trombosada: masa azulada dolorosa, manejo analgesia; excision si <72 h e intenso. Fisura: dolor al evacuar y sangrado rojo, hipertonía esfinter, manejo fibra, banos, analgesia, nitroglicerina/diltiazem; lateral interna si cronica refractaria. Absceso: dolor pulsátil, fiebre o masa fluctuante; drenaje urgente, antibioticos solo si celulitis, DM, inmunosupresion o sepsis.",
  },
  {
    topic: "P24",
    area: "Cirugia",
    tags: ["fistula", "perianal"],
    question: "Absceso perianal: que error baja puntos?",
    answer: "No pedir imagen para retrasar drenaje si el absceso es clinico y fluctuante. El manejo es incisión y drenaje. Buscar Crohn, diabetes, inmunosupresion y fiebre. Explicar riesgo de fistula posterior. ATB no reemplaza drenaje; se agregan si hay celulitis extensa, sepsis, inmunosupresion, valvulopatia o diabetes complicada.",
  },
  {
    topic: "P25",
    area: "Cirugia",
    tags: ["EAOP", "Rutherford"],
    question: "Claudicacion: que debe incluir tu respuesta para sonar completa?",
    answer: "Factores de riesgo cardiovascular, distancia de marcha, reposo, heridas. Examen vascular completo y ITB. Manejo base: dejar tabaco, ejercicio supervisado, estatina, antiagregante, control DM/HTA. Revascularizar si claudicacion limitante pese a manejo o isquemia critica. Rutherford/Fontaine ayudan a graduar; dolor de reposo y ulceras son amenaza de extremidad.",
  },
  {
    topic: "P26",
    area: "Cirugia",
    tags: ["isquemia aguda", "6P"],
    question: "Isquemia aguda de extremidad: que haces antes de tener todos los examenes?",
    answer: "Reconocer 6P: pain, pallor, pulselessness, paresthesia, paralysis, poikilothermia. Heparina no fraccionada EV inmediata salvo contraindicacion, analgesia, proteger extremidad, avisar vascular. Si amenaza irreversible o deficit motor/sensitivo: revascularizacion urgente sin retrasar por imagen. Si viable: angioTAC/duplex para planificar.",
  },
  {
    topic: "P27",
    area: "Cirugia",
    tags: ["isquemia mesenterica"],
    question: "Dolor abdominal desproporcionado en paciente con FA: como no perder el diagnostico?",
    answer: "Pensar isquemia mesenterica. Pedir lactato pero no esperar que este elevado para diagnosticar; angioTAC precoz. Manejo: reanimacion, antibioticos de amplio espectro, heparina EV si no contraindicado, cirugia/vascular/intervencionismo. Peritonitis o necrosis: laparotomia urgente.",
  },
  {
    topic: "P28",
    area: "Cirugia",
    tags: ["TEP", "Wells"],
    question: "Disnea posoperatoria y pierna hinchada: respuesta completa para TEP.",
    answer: "Estratifica estabilidad. Inestable con shock: manejo ABC, anticoagulacion si no contraindicada, considerar trombolisis o embolectomia. Estable: Wells/Ginebra, dímero D si baja probabilidad, angioTAC si probabilidad alta. Tratamiento: HBPM o anticoagulante oral directo; trombolisis en TEP masivo. Profilaxis perioperatoria segun riesgo.",
  },
  {
    topic: "P30",
    area: "Cirugia",
    tags: ["BIRADS", "mama"],
    question: "Nodulo mamario BIRADS 4: que dices para puntaje alto?",
    answer: "BIRADS 4 siempre se biopsia; 4A baja, 4B intermedia, 4C alta sospecha. Imagen sospechosa: espiculacion, microcalcificaciones pleomorficas agrupadas/lineales, distorsion arquitectural, masa irregular o mas alta que ancha en eco. Preferir biopsia core; si microcalcificaciones no visibles en eco, biopsia estereotaxica/BED. Activar GES y pedir receptores si cancer.",
  },
  {
    topic: "P30",
    area: "Cirugia",
    tags: ["mama", "subtipos"],
    question: "Cancer de mama: subtipos moleculares clasicos que conviene dominar.",
    answer: "Luminal A: RH+, HER2-, Ki67 bajo, hormonoterapia. Luminal B: RH+ con Ki67 alto y/o HER2+, QT segun riesgo y anti-HER2 si HER2+. HER2 enriquecido: RH-, HER2+, anti-HER2 + QT. Triple negativo: RH-, HER2-, QT, peor pronostico. Siempre etapificar y decidir cirugia, RT, QT, HT y anti-HER2 por etapa/subtipo.",
  },
  {
    topic: "P31",
    area: "Cirugia",
    tags: ["acalasia", "Chicago"],
    question: "Disfagia ilogica: como demuestras que sabes acalasia?",
    answer: "Disfagia a solidos y liquidos desde inicio, regurgitacion, baja de peso moderada. Primero EDA para descartar cancer/pseudoacalasia; esofagograma muestra pico de pajaro; diagnostico con manometria de alta resolucion. Chicago I, II, III. Tratamiento: dilatacion neumatica, Heller + funduplicatura o POEM; botox si alto riesgo.",
  },
  {
    topic: "P32",
    area: "Cirugia",
    tags: ["Barrett", "esofago"],
    question: "Disfagia logica progresiva: puntos clave de cancer de esofago y Barrett.",
    answer: "Solidos a liquidos, baja de peso: EDA + biopsia. Etapificar con EUS, TAC TAP y PET. Adenocarcinoma distal asociado a Barrett/obesidad/reflujo; escamoso medio-superior asociado a OH/tabaco. T1a puede ser reseccion endoscopica; localmente avanzado: neoadyuvancia tipo CROSS + esofagectomia; irresecable: quimioRT/stent.",
  },
  {
    topic: "P33",
    area: "Cirugia",
    tags: ["TIRADS", "Bethesda"],
    question: "Nodulo tiroideo: TIRADS/Bethesda y umbrales practicos.",
    answer: "TSH + ecografia tiroidea con TIRADS. ACR TIRADS 1 benigno, 2 no sospechoso, 3 leve, 4 moderado, 5 alto. PAF orientativa: TR5 >=1 cm, TR4 >=1,5 cm, TR3 >=2,5 cm; bajar umbral con adenopatia o alto riesgo. Bethesda I no diagnostico, II benigno, III AUS/FLUS, IV neoplasia folicular, V sospechoso, VI maligno.",
  },
  {
    topic: "P34",
    area: "Cirugia",
    tags: ["tiroides", "postoperatorio"],
    question: "Cancer de tiroides: que complicaciones post-tiroidectomia te pueden repreguntar?",
    answer: "Hematoma cervical con estridor es emergencia: abrir herida en cama si compromiso de via aerea y llevar a pabellon. Hipocalcemia por hipoparatiroidismo: parestesias, Chvostek/Trousseau, calcio EV si sintomatica. Lesion recurrente laringeo: disfonia; bilateral puede obstruir via aerea. Seguimiento con tiroglobulina en diferenciado y levotiroxina supresora segun riesgo.",
  },
  {
    topic: "P35",
    area: "Cirugia",
    tags: ["polipo vesicular", "porcentajes"],
    question: "Polipo vesicular: cortes que suelen preguntar.",
    answer: "Colecistectomia si polipo >=10 mm, crecimiento, sesil, edad mayor, PSC, calculos/sintomas o factores de riesgo. 6-9 mm se vigila o opera segun riesgo; <6 mm suele control. Diferenciar colesterolosis de adenoma. Vesicula en porcelana/escleroatrofica con riesgo oncologico suele inclinar a cirugia.",
  },
  {
    topic: "P17",
    area: "Cirugia",
    tags: ["cancer vesicula"],
    question: "Cancer de vesicula incidental post colecistectomia: que cambia segun T?",
    answer: "Tis/T1a puede bastar colecistectomia simple. T1b o mayor suele requerir re-reseccion hepática de lecho vesicular/segmentos IVb-V + linfadenectomia si condiciones lo permiten. Siempre etapificar con imagen. Sospecha preoperatoria o vesicula escleroatrofica/porcelana demanda plan oncologico, no romper vesicula.",
  },
  {
    topic: "P38",
    area: "Cirugia",
    tags: ["fasceitis", "Fournier"],
    question: "Dolor desproporcionado en piel o Fournier: manejo que no puede faltar.",
    answer: "Sospecha clinica manda. No esperar imagen si hay toxicidad, crepitacion, necrosis o dolor desproporcionado. Reanimacion, lactato, cultivos si no retrasan, antibioticos amplios: pip-tazo + clindamicina + vancomicina, y aseo quirurgico/desbridamiento urgente, repetido si es necesario. En Fournier, evaluar urologia/cirugia y control del foco.",
  },
  {
    topic: "P40",
    area: "Cirugia",
    tags: ["sepsis", "shock"],
    question: "Sepsis quirurgica: paquete inicial con dosis.",
    answer: "Reconocer qSOFA/SOFA y shock. Lactato, hemocultivos si no retrasan, antibioticos en la primera hora, cristaloide 30 mL/kg si hipoperfusion, noradrenalina para PAM >=65 si persiste hipotension, control del foco precoz. Reevaluar perfusion, diuresis, lactato y necesidad de UCI.",
  },
  {
    topic: "P41",
    area: "Cirugia",
    tags: ["ATLS", "trauma"],
    question: "Politrauma: estructura ATLS que debes recitar ordenada.",
    answer: "A con control cervical, B ventilacion y lesiones letales, C circulacion/hemorragia, D neurologico, E exposicion y prevenir hipotermia. Adjuntos: eFAST, Rx torax/pelvis, labs. Hemorragia mata: control externo, pelvis binder si sospecha, protocolo transfusion masiva. No ir a TAC inestable sin controlar ABC.",
  },
  {
    topic: "P42",
    area: "Cirugia",
    tags: ["neumotorax", "pleurostomia"],
    question: "Neumotorax a tension: como respondes sin pedir imagen?",
    answer: "Diagnostico clinico: shock, hipoxia, murmullo abolido, hiperresonancia, desviacion traqueal tardia, ingurgitacion yugular. Descompresion inmediata con aguja o toracostomia digital segun recurso, luego pleurostomia. Tubo en 4-5 espacio intercostal linea axilar anterior/media, borde superior de costilla, conectado a sello de agua.",
  },
  {
    topic: "P43",
    area: "Cirugia",
    tags: ["fiebre postop", "5W"],
    question: "Fiebre postoperatoria: como la ordenas sin caer en pedir TAC a todos?",
    answer: "Por tiempo y foco: Wind atelectasia/neumonia, Water ITU/sonda, Wound herida/absceso, Walking TVP/TEP, Wonder drugs/transfusion. Primeras 24-48 h muchas son inflamatorias, pero evalua estabilidad. Historia quirurgica, examen herida, vias, sonda, pulmon, orina. Labs e imagen dirigidos; manejo segun foco y retirar dispositivos innecesarios.",
  },
  {
    topic: "P45",
    area: "Cirugia",
    tags: ["quemaduras", "Parkland"],
    question: "Quemado: calculos y decisiones iniciales de alto rendimiento.",
    answer: "ABC, detener quemadura, analgesia, retirar ropa/joyas, cubrir, prevenir hipotermia. Regla de los 9 o Lund-Browder. Parkland: 4 mL x kg x %SCQ en 24 h, mitad en primeras 8 h desde quemadura, titular a diuresis. Derivar gran quemado, cara/manos/genitales, inhalacion, electrica, quimica, circunferencial o comorbilidad.",
  },
  {
    topic: "P47",
    area: "Urologia",
    tags: ["litiasis", "colico renal"],
    question: "Colico renal: analgesia, imagen y cuando hospitalizas.",
    answer: "Analgesia con AINE si no contraindicado (ketorolaco/ketoprofeno/diclofenaco), paracetamol/metamizol y opioide titulado si dolor severo; antiemetico e hidratacion sin sobrecargar. PieloTAC sin contraste es gold standard. Hospitalizar si fiebre/sepsis, monorreno, AKI, anuria, dolor/vomitos intratables, embarazo, inmunosupresion o litiasis obstructiva complicada.",
  },
  {
    topic: "P47",
    area: "Urologia",
    tags: ["litiasis", "prevencion"],
    question: "Prevencion de litiasis: frase que evita errores frecuentes.",
    answer: "Aumentar agua para diuresis >2-2,5 L/dia, reducir sodio y proteina animal excesiva, mantener calcio dietario normal (no suspender calcio salvo indicacion), bajar oxalato si corresponde. Estudio metabolico si recurrente, bilateral, joven, monorreno, nefrocalcinosis o composicion especial.",
  },
  {
    topic: "P48",
    area: "Urologia",
    tags: ["hematuria", "UroTAC"],
    question: "Hematuria macroscopica: que estudio pides y que no debes confundir?",
    answer: "Hematuria macroscopica en adulto, sobre todo fumador, es cancer urotelial hasta demostrar lo contrario. Estudio: urocultivo si infeccion, creatinina, citologia segun caso, cistoscopia y UroTAC con fase excretora. No confundir con PieloTAC sin contraste, que es para litiasis. Si coágulos/retencion: sonda 3 vias, lavado manual e irrigacion continua.",
  },
  {
    topic: "P48",
    area: "Urologia",
    tags: ["cancer vesical", "RTU"],
    question: "Cancer vesical: detalles de RTU y tratamiento intravesical.",
    answer: "RTU vesical debe incluir detrusor para etapificar. Re-RTU si T1, alto grado, reseccion incompleta o sin muscular en muestra. Mitomicina intravesical inmediata en bajo riesgo si no hay perforacion/sangrado significativo. BCG para alto riesgo no músculo invasor. Músculo invasor: cistectomia radical o trimodal en seleccionados.",
  },
  {
    topic: "P50",
    area: "Urologia",
    tags: ["RAO", "HBP"],
    question: "RAO por HBP: manejo inicial y complicaciones que pueden repreguntar.",
    answer: "Evaluar dolor, globo, creatinina, ELP, infección. Sonda Foley con tecnica esteril y lubricante; si no pasa por sospecha uretral/trauma, no forzar y llamar urologia. Iniciar alfa-bloqueo, controlar diuresis postobstructiva y hematuria descompresiva. No olvidar parafimosis post sonda. Sindrome post-RTU: hiponatremia/confusion por absorcion de irrigante.",
  },
  {
    topic: "P51",
    area: "Urologia",
    tags: ["prostata", "PSA"],
    question: "PSA elevado: como contestas sin indicar biopsia a ciegas?",
    answer: "Confirmar PSA, descartar infección, instrumentacion, eyaculacion reciente; tacto rectal. Derivar para RNM multiparametrica PI-RADS y biopsia dirigida/sistematica segun riesgo. Estratificar con Gleason/ISUP, PSA, T y D'Amico: bajo, intermedio, alto. Tratamiento: vigilancia activa en bajo riesgo seleccionado, prostatectomia/RT, hormonoterapia segun etapa.",
  },
  {
    topic: "P52",
    area: "Urologia",
    tags: ["pionefrosis", "sepsis"],
    question: "Litiasis obstructiva con fiebre: conducta exacta.",
    answer: "Es urosepsis potencial: NPO, fluidos, cultivos si no retrasan, antibiotico EV (ceftriaxona o pip-tazo si grave), analgesia, monitorizacion, y drenaje urgente del sistema colector con cateter doble J o nefrostomia. No resolver la piedra en el mismo tiempo si esta septico; primero drenar y estabilizar.",
  },
  {
    topic: "P53",
    area: "Urologia",
    tags: ["uretra", "cistostomia"],
    question: "Trauma uretral: cuando no debes instalar Foley?",
    answer: "Sangre en meato, hematoma perineal, prostata alta, fractura de pelvis o imposibilidad de orinar sugieren lesion uretral. No forzar Foley. Hacer uretrografia retrograda si estable y llamar urologia; drenaje suprapubico si retencion. En hemovejiga con coágulos por hematuria tumoral, evitar puncion suprapubica a ciegas: primero sonda 3 vias/lavado si se puede.",
  },
  {
    topic: "P54",
    area: "Urologia",
    tags: ["testiculo", "tumor"],
    question: "Masa testicular: estudio y marcadores que hay que saber.",
    answer: "Masa intratesticular solida indolora es cancer hasta demostrar lo contrario. Eco testicular, marcadores AFP, beta-hCG y LDH antes de cirugia, TAC TAP para etapificacion. No biopsia transescrotal. Tratamiento inicial: orquiectomia radical inguinal. Seminoma suele radiosensible; no seminoma segun etapa/quimio.",
  },
  {
    topic: "P55",
    area: "Urologia",
    tags: ["torsion", "urgencia"],
    question: "Dolor testicular agudo: como no perder torsion?",
    answer: "Inicio brusco, dolor intenso, nauseas, testiculo alto/horizontal, reflejo cremasterico abolido. Si alta sospecha, exploracion quirurgica inmediata sin esperar eco. Eco Doppler si duda y no retrasa. Manejo: detorsion y orquidopexia bilateral; ventana ideal antes de 6 horas.",
  },
  {
    topic: "P57",
    area: "Urologia",
    tags: ["ITS", "prostatitis"],
    question: "Uretritis y prostatitis: tratamientos que conviene tener listos.",
    answer: "Uretritis: ceftriaxona 500 mg IM dosis unica + doxiciclina 100 mg VO c/12 h por 7 dias, tratar parejas y abstinencia. Prostatitis aguda: fiebre, dolor perineal, LUTS, prostata dolorosa; urocultivo, evitar masaje prostatico, ciprofloxacino 500 mg c/12 h 4-6 semanas si ambulatorio o ceftriaxona/pip-tazo EV si grave.",
  },
  {
    topic: "P58",
    area: "Urologia",
    tags: ["Bosniak", "renal"],
    question: "Quiste renal incidental: Bosniak resumido para oral.",
    answer: "Bosniak I simple benigno, II minimamente complejo benigno, IIF requiere seguimiento, III indeterminado con alta sospecha y suele cirugia/ablacion segun paciente, IV con componente solido realzante es maligno hasta demostrar lo contrario. Estudio con TAC/RNM con contraste para realce. Diferenciar de masa solida renal.",
  },
  {
    topic: "P49",
    area: "Urologia",
    tags: ["masa renal"],
    question: "Masa renal solida incidental: enfoque de alto rendimiento.",
    answer: "TAC/RNM con contraste protocolo renal, etapificacion, funcion renal y contralateral. No biopsiar de rutina si imagen tipica y candidato quirurgico; considerar biopsia si duda, metastasico antes de terapia sistemica o candidato a ablacion/vigilancia. Nefrectomia parcial si pequena y factible; radical si grande/central o no preservable.",
  },
  {
    topic: "P59",
    area: "Anestesia",
    tags: ["ASA", "MET"],
    question: "Evaluacion preanestesica: ASA, MET y examenes.",
    answer: "ASA I sano, II enfermedad leve, III severa controlada, IV severa amenaza constante, V moribundo. Capacidad funcional >4 MET tranquiliza. No pedir examenes de rutina sin indicacion; pedir segun edad, comorbilidad y cirugia. Evaluar via aerea, ayuno, alergias, medicamentos, anticoagulantes, riesgo cardiopulmonar y consentimiento.",
  },
  {
    topic: "P56",
    area: "Anestesia",
    tags: ["SIR", "estomago lleno"],
    question: "Paciente estomago lleno: secuencia de induccion rapida con dosis.",
    answer: "Preparar plan y rescate, preoxigenar, aspiracion disponible, monitorizacion, induccion con etomidato 0,3 mg/kg o ketamina 1-2 mg/kg si shock, propofol 1-2 mg/kg si estable, bloqueador succinilcolina 1-1,5 mg/kg o rocuronio 1,2 mg/kg, no ventilar a presion salvo necesidad, intubar, confirmar con capnografia.",
  },
  {
    topic: "P60",
    area: "Anestesia",
    tags: ["via aerea", "Cormack"],
    question: "Cormack III en laringoscopia: que haces?",
    answer: "Pedir ayuda, optimizar posicion, BURP/maniobra externa, cambiar hoja o videolaringoscopio, usar bougie si ves epiglotis, limitar intentos y oxigenar entre ellos. Si no intubo pero ventilo, despierto o uso supraglotico/plan alternativo. Si no intubo/no ventilo: cricotiroidotomia. Tener plan A-B-C-D antes de inducir.",
  },
  {
    topic: "P60",
    area: "Anestesia",
    tags: ["Mallampati", "VAD"],
    question: "Predictores de via aerea dificil que no pueden faltar.",
    answer: "Mallampati III-IV, apertura oral <3 cm, distancia tiromentoniana <6 cm, movilidad cervical limitada, obesidad/SAHOS, barba, incisivos prominentes, cuello corto, masas/trauma/quemadura. Evaluar ventilacion con mascara, laringoscopia, supraglotico y crico. Lo clave es verbalizar plan de rescate.",
  },
  {
    topic: "P61",
    area: "Anestesia",
    tags: ["anafilaxia", "intraop"],
    question: "Shock tras induccion: anafilaxia perioperatoria con dosis.",
    answer: "Suspender gatillante, pedir ayuda, 100% O2, asegurar via aerea, cristaloides 30 mL/kg, adrenalina EV titulada 10-100 mcg en intraoperatorio o infusion 0,05-0,1 mcg/kg/min; IM 0,5 mg si contexto no monitorizado. Broncodilatador, hidrocortisona 200 mg, antihistaminicos. Tomar triptasa si se puede y registrar alergia.",
  },
  {
    topic: "P62",
    area: "Anestesia",
    tags: ["neuroaxial", "contraindicaciones"],
    question: "Raquidea/epidural: contraindicaciones absolutas y complicaciones.",
    answer: "Contraindicaciones: rechazo, infección en sitio, coagulopatia/anticoagulacion no segura, hipovolemia severa/shock, hipertension intracraneana por masa. Complicaciones: hipotension, bradicardia, cefalea postpuncion, retencion urinaria, hematoma epidural, absceso, lesion neurologica. Manejo hipotension: fluidos prudentes y vasopresores.",
  },
  {
    topic: "P63",
    area: "Anestesia",
    tags: ["dolor postop", "analgesia"],
    question: "Dolor postoperatorio: esquema multimodal razonable con dosis.",
    answer: "Paracetamol 1 g c/6-8 h, metamizol 1-2 g c/6-8 h o AINE si no contraindicado, opioide titulado para dolor severo (morfina 2-4 mg EV o 0,05-0,1 mg/kg), antiemetico y rescates. Considerar bloqueo regional/epidural segun cirugia. Ajustar en ERC, adulto mayor, SAHOS y hepatopatia.",
  },
  {
    topic: "P64",
    area: "Anestesia",
    tags: ["ACLS", "PCR"],
    question: "PCR perioperatorio: algoritmo adulto que suelen pedir.",
    answer: "Compresiones de calidad, desfibrilar ritmos shockeables, adrenalina 1 mg EV/IO cada 3-5 min, amiodarona 300 mg luego 150 mg en FV/TV refractaria, buscar H y T. En perioperatorio pensar hipovolemia, hipoxia, hiperK, acidosis, trombosis/TEP, taponamiento, neumotorax a tension, toxicos/anestesicos.",
  },
  {
    topic: "P65",
    area: "Anestesia",
    tags: ["LAST", "intralipid"],
    question: "Toxicidad por anestesicos locales: signos y tratamiento con Intralipid.",
    answer: "Sintomas neurologicos: tinnitus, sabor metalico, parestesias, agitacion, convulsiones; cardiovasculares: arritmias, colapso. Suspender anestesico, pedir ayuda, via aerea/O2, benzodiacepina para convulsiones, evitar grandes dosis de adrenalina. Intralipid 20%: bolo 1,5 mL/kg y luego infusion 0,25 mL/kg/min, max 12 mL/kg.",
  },
  {
    topic: "P65",
    area: "Anestesia",
    tags: ["hipertermia maligna"],
    question: "Hipertermia maligna: gatillantes, clinica y tratamiento.",
    answer: "Gatillantes: halogenados y succinilcolina. Clinica: aumento EtCO2, rigidez, hipertermia tardia, taquicardia, acidosis, hiperK, rabdomiolisis. Manejo: suspender gatillantes, 100% O2 alto flujo, dantroleno 2,5 mg/kg EV repetido, enfriar, tratar hiperK/acidosis, UCI y avisar. No esperar fiebre para sospechar.",
  },
  {
    topic: "P65",
    area: "Anestesia",
    tags: ["anestesicos locales", "pH"],
    question: "Por que falla la anestesia local en tejido infectado?",
    answer: "Los anestesicos locales son bases debiles; en medio acido aumenta la fraccion ionizada y penetra menos al nervio, por eso funcionan peor en infeccion. Tambien hay mayor vascularidad y dolor. Considerar bloqueo regional a distancia, drenaje adecuado y analgesia sistemica.",
  },
  {
    topic: "P34",
    area: "Cirugia",
    tags: ["GES", "tiroides"],
    question: "Cancer de tiroides: que seguimiento y GES deberias mencionar?",
    answer: "En diferenciado: seguimiento con tiroglobulina y anticuerpos anti-Tg, ecografia cervical y TSH suprimida segun riesgo. I-131 segun riesgo. Evitar contraste yodado innecesario si se planifica I-131. GES cancer de tiroides: confirmacion y tratamiento con plazos garantizados.",
  },
  {
    topic: "P36",
    area: "Cirugia",
    tags: ["mordedura", "rabia", "tetanos"],
    question: "Mordedura: que cubres en manejo inicial?",
    answer: "Aseo abundante, retirar cuerpos extraños, evaluar tendones/nervios/vasos, decidir cierre diferido si alto riesgo, analgesia. Amoxicilina/clavulanato si perro/gato/humano o herida profunda/mano/cara/inmunosupresion. Profilaxis tetanos segun vacunas; rabia segun animal, disponibilidad de observacion y epidemiologia local.",
  },
  {
    topic: "P44",
    area: "Cirugia",
    tags: ["mano", "panadizo"],
    question: "Panadizo/tenosinovitis: que signos y conducta importan?",
    answer: "Paroniquia o panadizo puede requerir drenaje si hay coleccion. Tenosinovitis flexora: signos de Kanavel: dedo en flexion, dolor a extension pasiva, dolor en vaina, aumento fusiforme. Es urgencia: inmovilizar, elevar, antibioticos EV y evaluacion quirurgica para drenaje.",
  },
  {
    topic: "P66",
    area: "Cirugia",
    tags: ["nodulo pulmonar", "pleura"],
    question: "Nodulo pulmonar incidental: como lo ordenas sin sobreactuar?",
    answer: "Estratificar por tamano, solido/subsolido, riesgo tabaco/edad, crecimiento y morfologia. Revisar imagenes previas. TAC de torax de baja dosis para seguimiento si bajo riesgo; PET/biopsia/cirugia si mayor riesgo o >8 mm sospechoso. Sindrome pleural: confirmar con imagen, toracocentesis diagnostica si derrame relevante.",
  },
  {
    topic: "P67",
    area: "Cirugia",
    tags: ["pie diabetico", "Wagner"],
    question: "Pie diabetico: que no puede faltar en un oral completo?",
    answer: "Evaluar sepsis, perfusion, neuropatia, extension, osteomielitis y control metabolico. Clasificar con Wagner/Texas si piden. Manejo: descarga, aseo/desbridamiento, curaciones, cultivo profundo si infectado, antibioticos segun gravedad, revascularizacion si isquemia, amputacion si necrosis extensa/no viable. Sospechar osteomielitis con prueba hueso-sonda, Rx/RNM.",
  },
  {
    topic: "Apx01",
    area: "Dosis",
    tags: ["farmacos", "dosis"],
    question: "Dosis que conviene tener automaticas antes del pretitulo.",
    answer: "Cefazolina 2 g EV preincision; ceftriaxona 2 g EV c/24 h + metronidazol 500 mg c/8 h; pip-tazo 4,5 g c/6-8 h; morfina 0,05-0,1 mg/kg EV titulada; ondansetron 4 mg; noradrenalina 0,05-0,5 mcg/kg/min; adrenalina PCR 1 mg cada 3-5 min; enoxaparina profilaxis 40 mg SC/dia.",
  },
  {
    topic: "Apx02",
    area: "GES",
    tags: ["GES", "plazos", "Chile"],
    question: "GES que se repiten en pretitulos quirurgicos: que deberias mencionar si aparece el caso?",
    answer: "Colelitiasis sintomatica 35-49 anos, cancer gastrico, mama, tiroides, colorrectal, vesical, HBP sintomatica, politrauma grave y gran quemado. En oral no basta decir derivar: nombra que activa garantia, plazos de confirmacion/tratamiento cuando el resumen los trae, y que no se debe demorar manejo urgente por el tramite GES.",
  },
  {
    topic: "Apx03",
    area: "Clasificaciones",
    tags: ["clasificaciones", "oral"],
    question: "Lista corta de clasificaciones que una comision puede pedir en cualquier momento.",
    answer: "Alvarado/AIR, Hinchey, Tokyo, ASGE, Atlanta/Marshall/Ranson/Balthazar, Forrest, Borrmann/Lauren, TNM, BIRADS, TIRADS/Bethesda, ASA/Mallampati/Cormack, Wells, Rutherford/Fontaine, Bosniak, Gleason/ISUP/D'Amico, Parkland/Lund-Browder, Wagner/Texas.",
  },
];

init();

async function init() {
  renderLoading();
  bindEvents();
  applyLayoutState();

  try {
    state.raw = await loadSourceMarkdown();
    state.topics = parseTopics(state.raw);
    state.topicById = new Map(state.topics.map((topic) => [topic.id, topic]));
    state.headingToId = buildHeadingMap(state.topics);
    enrichTopicLinks();
    state.realCards = REAL_EXAM_CARDS.map((card, index) => normalizeRealCard(card, index));
    state.cards = [...state.realCards, ...generateAutoCards(state.topics)];
    state.cases = [...REAL_CASES.map(normalizeRealCase), ...generateAutoCases(state.topics)];
    state.currentCaseId = state.cases[0]?.id || null;
    state.commissionCaseIds = generateCommissionCaseIds();
    await hydrateProgressFromFile();

    renderSidebar();
    setStatus();
    route();
    window.addEventListener("hashchange", route);
  } catch (error) {
    el.content.innerHTML = `
      <div class="empty-state">
        <h2>No pude cargar el resumen</h2>
        <p>Levanta esta carpeta con servidor local desde 30_work/outputs. Error: ${escapeHTML(error.message)}</p>
      </div>
    `;
    el.status.textContent = "Error cargando resumen";
  }
}

async function loadSourceMarkdown() {
  const errors = [];

  for (const sourceFile of SOURCE_FILES) {
    try {
      const response = await fetch(sourceFile, { cache: "no-cache" });
      if (response.ok) return response.text();
      errors.push(`${sourceFile}: ${response.status}`);
    } catch (error) {
      errors.push(`${sourceFile}: ${error.message}`);
    }
  }

  throw new Error(`No se pudo cargar Resumen Claude — Pretitulos.md (${errors.join("; ")})`);
}

function bindEvents() {
  el.search.addEventListener("input", () => {
    state.query = el.search.value.trim();
    renderSidebar();
    if (currentRouteName() === "repreguntas") renderRepreguntas();
    if (currentRouteName() === "casos") renderCases();
  });

  document.querySelectorAll(".filter-btn").forEach((button) => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      document.querySelectorAll(".filter-btn").forEach((btn) => btn.classList.toggle("is-active", btn === button));
      renderSidebar();
    });
  });

  el.sidebarToggle.addEventListener("click", () => {
    toggleSidebar();
  });

  el.randomTopic.addEventListener("click", () => {
    const topic = pickRandom(randomTopicCandidates());
    if (topic) location.hash = `#/topic/${topic.id}`;
  });

  el.dueTopic.addEventListener("click", openFirstDueTopic);

  el.randomCard.addEventListener("click", () => {
    const card = pickRandom(randomCardCandidates());
    if (card && !filteredCards().some((item) => item.id === card.id)) {
      state.cardFilters.area = "all";
      state.cardFilters.type = "all";
      state.cardFilters.topic = "all";
    }
    state.currentCardId = card?.id || null;
    state.answerVisible = false;
    location.hash = "#/flashcards";
    renderFlashcards();
  });

  el.content.addEventListener("pointerdown", (event) => {
    const splitter = event.target.closest("[data-peek-splitter]");
    if (!splitter) return;
    startPeekResize(event);
  });

  el.content.addEventListener("mousedown", (event) => {
    const splitter = event.target.closest("[data-peek-splitter]");
    if (!splitter || event.button !== 0) return;
    startPeekResize(event);
  });

  el.content.addEventListener("click", (event) => {
    const topicLink = event.target.closest("[data-topic-link]");
    if (topicLink && event.target.closest(".peek-panel")) {
      event.preventDefault();
      openPeekTopic(topicLink.dataset.topicLink);
      return;
    }
    if (topicLink && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      openPeekTopic(topicLink.dataset.topicLink);
      return;
    }
    if (topicLink && !event.defaultPrevented) {
      pushTopicTrail(currentTopicId());
    }

    const target = event.target.closest("[data-action]");
    if (!target) return;
    const action = target.dataset.action;
    if (action === "peek-topic") {
      event.preventDefault();
      openPeekTopic(target.dataset.topic);
      return;
    }
    if (action === "close-peek") {
      closePeekTopic();
      return;
    }
    if (action === "open-peek-full") {
      openPeekTopicAsMain(target.dataset.topic);
      return;
    }
    if (action === "trail-back") {
      goBackTopicTrail();
      return;
    }
    if (action === "trail-open") {
      openTrailTopic(target.dataset.topic);
      return;
    }
    if (action === "practice-topic") {
      state.cardFilters.topic = target.dataset.topic || "all";
      state.cardFilters.area = "all";
      state.cardFilters.type = "all";
      state.currentCardId = filteredCards()[0]?.id || null;
      state.answerVisible = false;
      location.hash = "#/flashcards";
      renderFlashcards();
    }
    if (action === "open-oral-topic") {
      state.oral.topic = target.dataset.topic || state.oral.topic;
      state.oral.stepIndex = 0;
      state.oral.showAnswer = false;
      location.hash = "#/oral";
      renderOral();
    }
    if (action === "case-open") {
      state.currentCaseId = target.dataset.caseId || state.currentCaseId;
      renderCases();
    }
    if (action === "case-random") {
      const cases = filteredCases();
      state.currentCaseId = pickRandom(cases)?.id || state.currentCaseId;
      renderCases();
    }
    if (action === "case-oral") {
      const selected = selectedCase();
      if (selected) {
        state.oral.topic = selected.topic;
        state.oral.stepIndex = 0;
        state.oral.showAnswer = false;
        location.hash = "#/oral";
        renderOral();
      }
    }
    if (action === "commission-random") {
      state.commissionCaseIds = generateCommissionCaseIds();
      renderCommission();
    }
    if (action === "commission-open-case") {
      state.currentCaseId = target.dataset.caseId || state.currentCaseId;
      location.hash = "#/casos";
      renderCases();
    }
    if (action === "commission-oral") {
      const caseItem = state.cases.find((item) => item.id === target.dataset.caseId);
      if (caseItem) {
        state.oral.topic = caseItem.topic;
        state.oral.stepIndex = 0;
        state.oral.showAnswer = false;
        location.hash = "#/oral";
        renderOral();
      }
    }
    if (action === "show-answer") {
      state.answerVisible = true;
      renderFlashcards();
    }
    if (action === "next-card") {
      nextCard();
      renderFlashcards();
    }
    if (action === "rate-card") {
      rateCard(target.dataset.value);
      nextCard();
      renderFlashcards();
    }
    if (action === "clear-progress") {
      if (confirm("Esto borrara el progreso local de temas, repasos y flashcards. Continuar?")) {
        state.progress = emptyProgress();
        saveProgress();
        renderProgress();
      }
    }
    if (action === "export-progress") {
      exportProgress();
    }
    if (action === "import-progress") {
      document.querySelector("#progressImport")?.click();
    }
    if (action === "set-topic-status") {
      setTopicStatus(target.dataset.topic, target.dataset.status);
      renderSidebar();
      route();
    }
    if (action === "review-topic") {
      markTopicReviewed(target.dataset.topic, target.dataset.source || "manual");
      renderSidebar();
      route();
    }
    if (action === "practice-due") {
      openFirstDueTopic();
    }
    if (action === "oral-prev") {
      state.oral.stepIndex = Math.max(0, state.oral.stepIndex - 1);
      state.oral.showAnswer = false;
      renderOral();
    }
    if (action === "oral-next") {
      const steps = buildOralSteps(selectedOralTopic());
      state.oral.stepIndex = Math.min(steps.length - 1, state.oral.stepIndex + 1);
      state.oral.showAnswer = false;
      renderOral();
    }
    if (action === "oral-jump") {
      state.oral.stepIndex = Number(target.dataset.step) || 0;
      state.oral.showAnswer = false;
      renderOral();
    }
    if (action === "oral-reveal") {
      state.oral.showAnswer = true;
      renderOral();
    }
    if (action === "oral-toggle-timer") {
      toggleOralTimer();
      renderOral();
    }
    if (action === "oral-reset-timer") {
      resetOralTimer();
      renderOral();
    }
  });

  el.content.addEventListener("change", (event) => {
    const progressImport = event.target.closest("[data-progress-import]");
    if (progressImport) {
      importProgress(progressImport.files?.[0]);
      progressImport.value = "";
      return;
    }

    const select = event.target.closest("[data-card-filter]");
    if (select) {
      state.cardFilters[select.dataset.cardFilter] = select.value;
      state.currentCardId = filteredCards()[0]?.id || null;
      state.answerVisible = false;
      renderFlashcards();
      return;
    }

    const oralControl = event.target.closest("[data-oral-control]");
    if (oralControl) {
      state.oral[oralControl.dataset.oralControl] = oralControl.value;
      state.oral.stepIndex = 0;
      state.oral.showAnswer = false;
      renderOral();
    }
  });
}

function parseTopics(markdown) {
  const clean = markdown.replace(/^---[\s\S]*?---\s*/, "");
  const headingRegex = /^##\s+((?:M|P)\d{2}|Apx\d{2})\s+(.+)$/gm;
  const matches = [...clean.matchAll(headingRegex)];

  return matches.map((match, index) => {
    const code = match[1];
    const title = match[2].trim();
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? clean.length;
    const body = clean.slice(start, end).trim();
    const kind = code.startsWith("M") ? "M" : code.startsWith("P") ? "P" : "Apx";
    const area = inferArea(code);
    const heading = `${code} ${title}`;
    const plain = stripMarkdown(`${heading}\n${body}`);
    return {
      id: code,
      code,
      title,
      heading,
      body,
      kind,
      area,
      plain,
      summary: extractSection(body, "Resumen rapido") || extractSection(body, "Motivo de consulta") || firstParagraph(body),
      links: [],
    };
  });
}

function buildHeadingMap(topics) {
  const map = new Map();
  topics.forEach((topic) => {
    map.set(normalizeHeading(topic.heading), topic.id);
    map.set(normalizeHeading(topic.title), topic.id);
    map.set(normalizeHeading(topic.code), topic.id);
  });
  return map;
}

function enrichTopicLinks() {
  const linkRegex = /\[\[#([^|\]]+)(?:\|([^\]]+))?\]\]/g;
  state.topics.forEach((topic) => {
    const found = [];
    for (const match of topic.body.matchAll(linkRegex)) {
      const target = resolveTopicId(match[1]);
      if (target && target !== topic.id && !found.includes(target)) found.push(target);
    }
    topic.links = found;
  });
}

function normalizeRealCard(card, index) {
  const topic = state.topicById.get(card.topic);
  return {
    id: `real-${index + 1}`,
    source: "pretitulos reales",
    type: "real",
    topic: card.topic,
    topicTitle: topic?.title || card.topic,
    area: card.area || topic?.area || "General",
    tags: card.tags || [],
    question: card.question,
    answer: card.answer,
  };
}

function normalizeRealCase(item) {
  return {
    ...item,
    source: item.source || "pretitulos pasados",
    priority: item.priority || "alta",
    linkedTopics: unique([item.topic, ...(item.linkedTopics || [])]),
    mustAsk: item.mustAsk || [],
    mustSay: item.mustSay || [],
    mistakes: item.mistakes || [],
    repreguntas: item.repreguntas || [],
  };
}

function generateAutoCards(topics) {
  const cards = [];
  topics.forEach((topic) => {
    const beforeTopic = cards.length;
    const sections = splitSections(topic.body);
    const resumen = pickSection(sections, ["Resumen rapido", "Motivo de consulta y forma de presentacion"]);
    if (resumen) {
      cards.push(autoCard(topic, "resumen", `En 60 segundos, como presentas ${topic.code} ${topic.title}?`, resumen.content));
    }

    const manejo = pickSection(sections, ["Manejo inicial", "Manejo inicial — asegura el 6", "Manejo inicial - asegura el 6"]);
    if (manejo) {
      cards.push(autoCard(topic, "manejo", `Manejo inicial de ${topic.title}: que dices primero?`, manejo.content));
    }

    const clasificaciones = pickSection(sections, ["Clasificaciones", "Clasificaciones que si o si hay que saber", "Tipos"]);
    if (clasificaciones) {
      cards.push(autoCard(topic, "clasificacion", `Clasificaciones de ${topic.title} que pueden preguntar.`, clasificaciones.content));
    }

    const perlas = pickSection(sections, ["Perlas", "Perlas de examen", "Perlas de comision"]);
    if (perlas) {
      bulletItems(perlas.content).slice(0, 3).forEach((item, index) => {
        cards.push(autoCard(topic, `perla-${index + 1}`, `Perla de comision en ${topic.title}.`, item));
      });
    }

    if (cards.length === beforeTopic && topic.body.trim()) {
      cards.push(autoCard(topic, "base", `Que debes recordar de ${topic.code} ${topic.title}?`, topic.body));
    }
  });
  return cards.map((card, index) => ({ ...card, id: `auto-${index + 1}` }));
}

function autoCard(topic, suffix, question, answer) {
  return {
    id: "",
    source: "resumen",
    type: "auto",
    topic: topic.id,
    topicTitle: topic.title,
    area: topic.area,
    tags: [topic.kind, suffix],
    question,
    answer: compactAnswer(answer),
  };
}

function generateAutoCases(topics) {
  return topics
    .filter((topic) => topic.kind === "M")
    .map((topic) => {
      const linked = topic.links.length ? topic.links : likelyPathologiesForMotivo(topic);
      return {
        id: `auto-case-${topic.id}`,
        title: `${topic.id} ${topic.title}`,
        source: "resumen por motivo",
        priority: blueprintPriorityForTopic(topic.id),
        topic: topic.id,
        linkedTopics: unique([topic.id, ...linked]),
        stem: trimText(topic.summary || firstParagraph(topic.body), 520),
        mustAsk: sectionBullets(topic, ["Anamnesis remota dirigida", "Anamnesis proxima", "Anamnesis proxima — agotar el motivo"]).slice(0, 8),
        mustSay: [
          trimText(sectionAnswer(topic, ["Sintesis oral para decir en comision", "Sintesis y razonamiento clinico"], topic.summary), 260),
          ...sectionBullets(topic, ["Manejo inicial por estabilidad", "Manejo inicial — asegura el 6"]).slice(0, 5),
        ].filter(Boolean),
        mistakes: sectionBullets(topic, ["Perlas de comision", "Perlas de examen", "Errores"]).slice(0, 6),
        repreguntas: linked.slice(0, 5).map((id) => {
          const linkedTopic = state.topicById.get(id);
          return linkedTopic ? `Defiende ${linkedTopic.code} ${linkedTopic.title}: clinica, diagnostico, manejo y clasificaciones.` : "";
        }).filter(Boolean),
      };
    });
}

function route() {
  const hash = location.hash || "#/dashboard";
  updateModeTabs();

  const topicMatch = hash.match(/^#\/topic\/([^/]+)$/);
  if (topicMatch) {
    renderTopic(topicMatch[1]);
    renderSidebar();
    return;
  }

  state.peekTopicId = null;
  el.content.classList.remove("has-peek");
  if (hash === "#/flashcards") {
    renderFlashcards();
    return;
  }
  if (hash === "#/oral") {
    renderOral();
    return;
  }
  if (hash === "#/casos") {
    renderCases();
    return;
  }
  if (hash === "#/comision") {
    renderCommission();
    return;
  }
  if (hash === "#/repreguntas") {
    renderRepreguntas();
    return;
  }
  if (hash === "#/progreso") {
    renderProgress();
    return;
  }
  renderDashboard();
}

function currentRouteName() {
  const hash = location.hash || "#/dashboard";
  if (hash.startsWith("#/topic/")) return "topic";
  return hash.replace("#/", "") || "dashboard";
}

function updateModeTabs() {
  const routeName = currentRouteName();
  document.querySelectorAll(".mode-tabs a").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.route === routeName || (routeName === "topic" && link.dataset.route === "dashboard"));
  });
}

function renderLoading() {
  const template = document.querySelector("#loadingTemplate");
  el.content.innerHTML = template.innerHTML;
}

function renderSidebar() {
  const topics = visibleTopics();
  const activeId = (location.hash.match(/^#\/topic\/([^/]+)$/) || [])[1];
  const groups = groupBy(topics, (topic) => `${topic.area} - ${topic.kindLabel || labelKind(topic.kind)}`);

  if (!topics.length) {
    el.topicList.innerHTML = `<div class="empty-state"><p>No hay temas para esa busqueda.</p></div>`;
    return;
  }

  el.topicList.innerHTML = Object.entries(groups)
    .map(([group, items]) => {
      return `
        <div class="topic-group">${escapeHTML(group)}</div>
        ${items
          .map(
            (topic) => {
              const due = topicReviewState(topic.id);
              return `
              <a class="topic-item ${activeId === topic.id ? "is-active" : ""} status-${topicStatus(topic.id)} ${due.className}" href="#/topic/${topic.id}">
                <span class="topic-code ${topic.kind}">${topic.code}</span>
                <span>
                  <span class="topic-title">${escapeHTML(topic.title)}</span>
                  <span class="topic-sub"><span class="status-dot"></span> ${escapeHTML(statusLabel(topicStatus(topic.id)))} · ${due.labelHTML} · ${escapeHTML(topic.area)} · ${cardCountForTopic(topic.id)} cards</span>
                </span>
              </a>
            `;
            },
          )
          .join("")}
      `;
    })
    .join("");
}

function renderDashboard() {
  setStatus();
  const counts = countByKind();
  const highYield = ["P02", "P09", "P13", "P15", "P18", "P30", "P33", "P48", "P52", "P60", "P65"]
    .map((id) => state.topicById.get(id))
    .filter(Boolean);
  const recent = recentCards().slice(0, 5);
  const due = dueTopics().slice(0, 8);
  const appendices = appendixTopics();

  el.content.innerHTML = `
    <section class="hero-panel">
      <h2>Panel de estudio pretitulo</h2>
      <p>Una plataforma local armada desde el resumen completo: motivos primero, patologias despues, enlaces internos y entrenamiento con repreguntas tipo comision.</p>
      <div class="dashboard-actions">
        <button class="action-btn primary" data-action="practice-due">Practicar pendiente</button>
        <a class="action-btn" href="#/progreso">Ver progreso</a>
        <a class="action-btn" href="#/oral">Oral 40 min</a>
        <a class="action-btn" href="#/casos">Casos</a>
      </div>
      <div class="hero-grid">
        <div class="metric"><strong>${counts.M}</strong><span>motivos de consulta</span></div>
        <div class="metric"><strong>${counts.P}</strong><span>patologias</span></div>
        <div class="metric"><strong>${counts.Apx}</strong><span>apendices de dosis/clasificaciones</span></div>
        <div class="metric"><strong>${state.cases.length}</strong><span>casos entrenables</span></div>
        <div class="metric"><strong>${state.cards.length}</strong><span>flashcards totales</span></div>
      </div>
    </section>

    <section class="study-grid">
      <article class="study-panel">
        <h3>Entrar por motivo</h3>
        <p>Parte como en la mesa: motivo de consulta, estabilidad, diferenciales, examenes, manejo inicial y links a patologias.</p>
        <a class="action-btn primary" href="#/topic/M01">Abrir M01</a>
      </article>
      <article class="study-panel">
        <h3>Oral 40 minutos</h3>
        <p>Simula una mesa completa: apertura, anamnesis, examen, diagnostico, manejo, clasificaciones y repreguntas.</p>
        <a class="action-btn primary" href="#/oral">Entrenar oral</a>
      </article>
      <article class="study-panel">
        <h3>Casos reales</h3>
        <p>Entra desde viñetas tipo comisión, con lo que tienes que preguntar, decir y evitar para aprobar.</p>
        <a class="action-btn primary" href="#/casos">Abrir casos</a>
      </article>
      <article class="study-panel">
        <h3>Mesa completa</h3>
        <p>Sortea una ronda con cirugía, urología y anestesia para practicar el ritmo real de comisión.</p>
        <a class="action-btn primary" href="#/comision">Simular mesa</a>
      </article>
      <article class="study-panel">
        <h3>Repreguntas reales</h3>
        <p>Banco curado con lo que suelen pedir: anatomia, porcentajes, clasificaciones, dosis y errores que bajan puntos.</p>
        <a class="action-btn primary" href="#/repreguntas">Practicar repreguntas</a>
      </article>
      <article class="study-panel">
        <h3>Flashcards</h3>
        <p>Mezcla cards del resumen y cards de comision. Puedes filtrar por area, tema o tipo.</p>
        <a class="action-btn primary" href="#/flashcards">Ir a flashcards</a>
      </article>
    </section>

    <section class="hero-panel">
      <h2>Repasar ahora</h2>
      ${
        due.length
          ? `<p>Estos temas estan sin repaso, vencidos o para hoy. El sistema los calcula desde tus marcas y flashcards.</p>
             <div class="topic-actions"><button class="action-btn primary" data-action="practice-due">Practicar primer pendiente</button><a class="action-btn" href="#/progreso">Ver progreso</a></div>
             <div class="repreguntas-list">${due.map((item) => renderMiniTopic(item.topic)).join("")}</div>`
          : `<p>No tienes repasos vencidos por ahora. Bien, esta parte del tablero esta respirando.</p>`
      }
    </section>

    <section class="hero-panel">
      <h2>Alta prioridad oral</h2>
      <div class="repreguntas-list">
        ${highYield.map(renderMiniTopic).join("")}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Mapa historico de prioridad</h2>
      <div class="repreguntas-list">
        ${EXAM_BLUEPRINT.slice(0, 8).map(renderBlueprintItem).join("")}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Apéndices rápidos</h2>
      <p>Tablas de rescate para dosis, GES, clasificaciones y errores que conviene revisar mientras defiendes casos.</p>
      <div class="repreguntas-list">
        ${appendices.map(renderMiniTopic).join("")}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Ultimas cards respondidas</h2>
      ${
        recent.length
          ? `<div class="repreguntas-list">${recent.map(renderRecentCard).join("")}</div>`
          : `<p>Todavia no hay progreso guardado. Parte con una card y marca Bien o Mal.</p>`
      }
    </section>
  `;
  focusContent();
}

function renderTopic(id) {
  const topic = state.topicById.get(id);
  if (!topic) {
    el.content.innerHTML = `<div class="empty-state"><h2>Tema no encontrado</h2><p>No existe ${escapeHTML(id)} en la nota fuente.</p></div>`;
    return;
  }

  const cards = cardsForTopic(topic.id);
  const real = cards.filter((card) => card.type === "real");
  const linkedTopics = topic.links.map((linkId) => state.topicById.get(linkId)).filter(Boolean);
  const backlinks = state.topics.filter((candidate) => candidate.links.includes(topic.id)).slice(0, 12);
  const appendices = appendixTopics();
  const status = topicStatus(topic.id);
  const memory = topicMemory(topic.id);
  const reviewState = topicReviewState(topic.id);
  const peekTopic = state.peekTopicId && state.peekTopicId !== topic.id ? state.topicById.get(state.peekTopicId) : null;
  if (state.peekTopicId && !peekTopic) state.peekTopicId = null;
  el.content.classList.toggle("has-peek", Boolean(peekTopic));

  el.content.innerHTML = `
    ${renderTopicTrail(topic.id)}
    <div class="topic-study-layout ${peekTopic ? "is-peeking" : ""}" ${peekTopic && state.peekWidth ? `style="--peek-width: ${state.peekWidth}px"` : ""}>
      <article class="topic-page">
        <header class="topic-header">
          <div class="topic-meta">
            <span class="pill">${escapeHTML(labelKind(topic.kind))}</span>
            <span class="pill">${escapeHTML(topic.area)}</span>
            <span class="pill status-${status}"><span class="status-dot"></span> ${escapeHTML(statusLabel(status))}</span>
            <span class="pill ${reviewState.className}">${reviewState.labelHTML}</span>
            <span class="pill">${cards.length} flashcards</span>
            <span class="pill">${real.length} repreguntas reales</span>
          </div>
          <h2>${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</h2>
          <p>${formatInline(trimText(topic.summary, 320))}</p>
          <div class="topic-command-strip">
            <div class="topic-state-block">
              ${renderTopicStatusControls(topic.id)}
              ${renderTopicMemory(topic.id, memory)}
            </div>
            <div class="topic-actions">
              ${renderBackButton()}
              <button class="action-btn primary" data-action="practice-topic" data-topic="${topic.id}" title="Practicar este tema">Practicar</button>
              <button class="action-btn" data-action="open-oral-topic" data-topic="${topic.id}">Oral 40 min</button>
              <button class="action-btn" data-action="review-topic" data-topic="${topic.id}" data-source="topic" title="Marcar repasado hoy">Repasado hoy</button>
              <a class="action-btn" href="#/repreguntas" title="Ver repreguntas">Repreguntas</a>
              <a class="action-btn" href="#/dashboard" title="Volver al panel">Panel</a>
            </div>
          </div>
        </header>
        <div class="topic-body">
          <div class="markdown">${renderMarkdown(topic.body)}</div>
          <aside class="side-study">
            <h3>Entrenamiento rapido</h3>
            ${real.slice(0, 4).map(renderMiniCard).join("") || `<div class="mini-card"><p>No hay repreguntas curadas especificas, pero hay flashcards automaticas desde la nota.</p></div>`}

            <h3>Links desde este tema</h3>
            ${linkedTopics.slice(0, 12).map(renderMiniTopic).join("") || `<div class="mini-card"><p>Sin links salientes detectados.</p></div>`}

            <h3>Tambien aparece en</h3>
            ${backlinks.map(renderMiniTopic).join("") || `<div class="mini-card"><p>No detecte backlinks directos.</p></div>`}

            <h3>Apéndices útiles</h3>
            ${appendices.map(renderMiniTopic).join("")}
          </aside>
        </div>
      </article>
      ${peekTopic ? `<div class="study-splitter" data-peek-splitter title="Arrastrar para ajustar el ancho"></div>${renderPeekPanel(peekTopic)}` : ""}
    </div>
  `;
  setStatus(`${topic.code} · ${topic.area} · ${cards.length} cards`);
  focusContent();
}

function renderTopicStatusControls(topicId) {
  const status = topicStatus(topicId);
  const options = [
    ["pending", "Pendiente"],
    ["read", "Leido"],
    ["studied", "Estudiado"],
    ["mastered", "Dominado"],
  ];
  return `
    <div class="status-actions" aria-label="Estado de estudio del tema">
      ${options
        .map(
          ([value, label]) =>
            `<button class="small-btn ${status === value ? "is-selected" : ""}" data-action="set-topic-status" data-topic="${topicId}" data-status="${value}">${label}</button>`,
        )
        .join("")}
    </div>
  `;
}

function renderTopicMemory(topicId, memory) {
  const review = topicReviewState(topicId);
  return `
    <div class="topic-meta">
      <span class="pill">Ultimo repaso: ${escapeHTML(formatDate(memory.lastReviewedAt))}</span>
      <span class="pill">Proximo: ${review.labelHTML}</span>
      <span class="pill">Cards ${memory.cardGood || 0}/${memory.cardBad || 0}</span>
      <span class="pill">${memory.reviewCount || 0} repasos</span>
    </div>
  `;
}

function renderBackButton() {
  const previousId = state.topicTrail.at(-1);
  const previous = previousId ? state.topicById.get(previousId) : null;
  if (!previous) return "";
  return `<button class="action-btn back-btn" data-action="trail-back" title="Volver a ${escapeAttr(previous.code)} ${escapeAttr(previous.title)}">Volver a ${escapeHTML(previous.code)}</button>`;
}

function renderTopicTrail(currentId) {
  const items = state.topicTrail.map((id) => state.topicById.get(id)).filter(Boolean).slice(-5);
  if (!items.length) return "";
  const current = state.topicById.get(currentId);
  return `
    <nav class="topic-trail" aria-label="Ruta de estudio">
      ${items
        .map((topic) => `<button class="trail-chip" data-action="trail-open" data-topic="${topic.id}">${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</button>`)
        .join(`<span class="trail-separator">/</span>`)}
      ${current ? `<span class="trail-separator">/</span><span class="trail-current">${escapeHTML(current.code)} ${escapeHTML(current.title)}</span>` : ""}
    </nav>
  `;
}

function renderPeekPanel(topic) {
  const cards = cardsForTopic(topic.id);
  const real = cards.filter((card) => card.type === "real");
  const linkedTopics = topic.links.map((linkId) => state.topicById.get(linkId)).filter(Boolean);
  const backlinks = state.topics.filter((candidate) => candidate.links.includes(topic.id)).slice(0, 8);
  const status = topicStatus(topic.id);
  const review = topicReviewState(topic.id);
  return `
    <aside class="peek-panel" aria-label="Vista lateral de ${escapeAttr(topic.title)}">
      <header class="peek-header">
        <button class="peek-close" data-action="close-peek" aria-label="Cerrar vista lateral" title="Cerrar vista lateral">X</button>
        <div class="topic-meta">
          <span class="pill">Vista lateral</span>
          <span class="pill">${escapeHTML(labelKind(topic.kind))}</span>
          <span class="pill status-${status}"><span class="status-dot"></span> ${escapeHTML(statusLabel(status))}</span>
          <span class="pill ${review.className}">${review.labelHTML}</span>
        </div>
        <h2>${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</h2>
        <p>${formatInline(trimText(topic.summary, 260))}</p>
        <div class="peek-study-state">
          ${renderTopicStatusControls(topic.id)}
          ${renderTopicMemory(topic.id, topicMemory(topic.id))}
        </div>
        <div class="topic-actions">
          <button class="action-btn primary" data-action="open-peek-full" data-topic="${topic.id}">Abrir como tema</button>
          <button class="action-btn" data-action="practice-topic" data-topic="${topic.id}">Practicar</button>
          <button class="action-btn" data-action="review-topic" data-topic="${topic.id}" data-source="topic">Marcar repasado hoy</button>
        </div>
      </header>
      <div class="peek-scroll">
        <div class="markdown">${renderMarkdown(topic.body)}</div>
        <section class="peek-bottom">
          <h3>Entrenamiento rapido</h3>
          ${real.slice(0, 3).map(renderMiniCard).join("") || `<div class="mini-card"><p>No hay repreguntas curadas especificas.</p></div>`}
          <h3>Links desde esta nota</h3>
          ${linkedTopics.slice(0, 8).map(renderMiniTopic).join("") || `<div class="mini-card"><p>Sin links salientes detectados.</p></div>`}
          <h3>Tambien aparece en</h3>
          ${backlinks.map(renderMiniTopic).join("") || `<div class="mini-card"><p>No detecte backlinks directos.</p></div>`}
        </section>
      </div>
    </aside>
  `;
}

function renderCases() {
  const cases = filteredCases();
  if (!state.currentCaseId || !cases.some((item) => item.id === state.currentCaseId)) {
    state.currentCaseId = cases[0]?.id || state.cases[0]?.id || null;
  }
  const current = selectedCase();
  if (!current) {
    el.content.innerHTML = `<div class="empty-state"><h2>Sin casos</h2><p>No pude construir casos desde el resumen.</p></div>`;
    return;
  }
  const topic = state.topicById.get(current.topic);
  const linked = current.linkedTopics.map((id) => state.topicById.get(id)).filter(Boolean);
  const casesForList = cases.slice(0, 80);

  el.content.innerHTML = `
    <section class="case-shell">
      <h2>Casos para aprobar pretitulo</h2>
      <p>Banco mixto: casos curados desde pretitulos pasados y casos automaticos desde cada motivo de consulta. Practica desde la viñeta, no desde la patologia ya revelada.</p>
      <div class="case-layout">
        <article class="case-panel">
          <div class="topic-meta">
            <span class="pill">${escapeHTML(current.priority)}</span>
            <span class="pill">${escapeHTML(current.source)}</span>
            <span class="pill">${escapeHTML(topic?.area || "General")}</span>
          </div>
          <h3>${escapeHTML(current.title)}</h3>
          <div class="case-stem">${escapeHTML(current.stem)}</div>
          <div class="oral-actions">
            <button class="action-btn primary" data-action="case-oral">Defender en oral 40 min</button>
            <button class="action-btn" data-action="case-random">Sortear otro caso</button>
            ${topic ? `<a class="action-btn" href="#/topic/${topic.id}">Abrir tema base</a>` : ""}
          </div>

          ${renderCaseSection("Preguntar si o si", current.mustAsk)}
          ${renderCaseSection("Decir para aprobar", current.mustSay)}
          ${renderCaseSection("Errores que te bajan", current.mistakes, true)}
          ${renderCaseSection("Repreguntas esperables", current.repreguntas)}
        </article>
        <aside class="flashcard-controls">
          <div class="study-panel">
            <h3>Temas conectados</h3>
            ${linked.map(renderMiniTopic).join("") || `<p>Sin temas conectados.</p>`}
          </div>
          <div class="study-panel">
            <h3>Regla de aprobacion</h3>
            <div class="checklist">
              ${approvalRubric(topic || current).map((item) => `<label class="check-item"><input type="checkbox"> <span>${escapeHTML(item)}</span></label>`).join("")}
            </div>
          </div>
        </aside>
      </div>
    </section>

    <section class="hero-panel">
      <h2>Lista de casos</h2>
      <div class="case-grid">
        ${casesForList.map(renderCaseItem).join("") || `<div class="empty-state"><p>No hay casos para esa busqueda.</p></div>`}
      </div>
    </section>
  `;
  setStatus(`${state.cases.length} casos · ${cases.length} visibles`);
  focusContent();
}

function renderCommission() {
  if (!state.commissionCaseIds.length) state.commissionCaseIds = generateCommissionCaseIds();
  const cases = state.commissionCaseIds.map((id) => state.cases.find((item) => item.id === id)).filter(Boolean);

  el.content.innerHTML = `
    <section class="case-shell">
      <h2>Mesa completa</h2>
      <p>Simula una ronda exigente: un caso quirurgico, uno urologico y uno anestesico. La meta es sostener orden, conducta y repreguntas sin perder el hilo.</p>
      <div class="oral-actions">
        <button class="action-btn primary" data-action="commission-random">Sortear nueva mesa</button>
        <a class="action-btn" href="#/casos">Banco de casos</a>
        <a class="action-btn" href="#/oral">Oral 40 min</a>
      </div>
    </section>

    <section class="case-grid">
      ${cases.map(renderCommissionCase).join("")}
    </section>

    <section class="hero-panel">
      <h2>Rubrica para pasar la mesa</h2>
      <div class="repreguntas-list">
        ${[
          "Nunca saltarse estabilidad y signos vitales aunque el caso parezca benigno.",
          "En cada caso decir diagnostico sindromatico antes que etiologico definitivo.",
          "Separar que haces ahora, que examen confirma y cual es el tratamiento definitivo.",
          "Tener una clasificacion o escala lista por tema: Tokyo, Forrest, Hinchey, Bosniak, ASA/Cormack, etc.",
          "Cerrar cada respuesta con una conducta y un error que evitaras.",
          "Si no sabes un dato fino, vuelve a seguridad del paciente: reanimar, derivar, controlar foco, no retrasar urgencias.",
        ].map((text) => `<div class="mini-card"><p>${escapeHTML(text)}</p></div>`).join("")}
      </div>
    </section>
  `;
  setStatus("Mesa completa · cirugia + urologia + anestesia");
  focusContent();
}

function renderCommissionCase(item) {
  const topic = state.topicById.get(item.topic);
  return `
    <article class="case-panel">
      <div class="topic-meta">
        <span class="pill">${escapeHTML(caseArea(item))}</span>
        <span class="pill">${escapeHTML(item.priority)}</span>
        <span class="pill">${escapeHTML(item.source)}</span>
      </div>
      <h3>${escapeHTML(item.title)}</h3>
      <div class="case-stem">${escapeHTML(item.stem)}</div>
      <div class="case-section">
        <h4>Lo que te tienen que escuchar</h4>
        <ul>${item.mustSay.slice(0, 4).map((point) => `<li>${formatInline(point)}</li>`).join("")}</ul>
      </div>
      <div class="case-section">
        <h4>Error critico</h4>
        <ul class="danger-list">${item.mistakes.slice(0, 3).map((point) => `<li>${formatInline(point)}</li>`).join("")}</ul>
      </div>
      <div class="oral-actions">
        <button class="action-btn primary" data-action="commission-oral" data-case-id="${escapeAttr(item.id)}">Defender</button>
        <button class="action-btn" data-action="commission-open-case" data-case-id="${escapeAttr(item.id)}">Ver pauta</button>
        ${topic ? `<a class="action-btn" href="#/topic/${topic.id}">${topic.id}</a>` : ""}
      </div>
    </article>
  `;
}

function renderCaseSection(title, items, danger = false) {
  return `
    <div class="case-section">
      <h4>${escapeHTML(title)}</h4>
      <ul class="${danger ? "danger-list" : ""}">
        ${items.map((item) => `<li>${formatInline(item)}</li>`).join("")}
      </ul>
    </div>
  `;
}

function renderCaseItem(item) {
  const topic = state.topicById.get(item.topic);
  return `
    <button class="case-item ${item.id === state.currentCaseId ? "is-active" : ""}" data-action="case-open" data-case-id="${escapeAttr(item.id)}">
      <strong>${escapeHTML(item.title)}</strong>
      <span class="topic-sub">${escapeHTML(item.priority)} · ${escapeHTML(item.source)} · ${escapeHTML(topic?.code || item.topic)}</span>
    </button>
  `;
}

function renderOral() {
  const topic = selectedOralTopic();
  const steps = buildOralSteps(topic);
  state.oral.stepIndex = Math.min(state.oral.stepIndex, steps.length - 1);
  const step = steps[state.oral.stepIndex];
  const related = relatedTopics(topic).slice(0, 10);
  const real = oralCards(topic).filter((card) => card.type === "real").slice(0, 6);
  const elapsed = oralElapsedMs();

  el.content.innerHTML = `
    <section class="oral-shell">
      <h2>Simulador oral 40 min</h2>
      <p>Entrena el pretitulo completo: no es responder corto, es sostener razonamiento, priorizar estabilidad y aguantar repreguntas de comision.</p>

      <div class="oral-layout">
        <article class="oral-stage">
          <div class="oral-stage-header">
            <div>
              <div class="card-meta">${escapeHTML(topic.code)} · ${escapeHTML(topic.area)} · ${state.oral.stepIndex + 1}/${steps.length}</div>
              <strong>${escapeHTML(topic.title)}</strong>
            </div>
            <div id="oralTimer" class="oral-timer">${formatDuration(elapsed)}</div>
          </div>
          <div class="oral-question">
            <div class="topic-meta">
              <span class="pill">${escapeHTML(step.minute)}</span>
              <span class="pill">${escapeHTML(step.phase)}</span>
              <span class="pill">${escapeHTML(labelKind(topic.kind))}</span>
            </div>
            <h3>${escapeHTML(step.question)}</h3>
            <p>${escapeHTML(step.coach)}</p>
            <div class="oral-answer ${state.oral.showAnswer ? "is-visible" : ""}">
              ${renderMarkdown(step.answer)}
            </div>
            <div class="oral-actions">
              <button class="action-btn" data-action="oral-prev">Anterior</button>
              <button class="action-btn primary" data-action="oral-reveal">Mostrar pauta</button>
              <button class="action-btn" data-action="oral-next">Siguiente</button>
              <button class="action-btn" data-action="oral-toggle-timer">${state.oral.running ? "Pausar" : "Iniciar"} timer</button>
              <button class="action-btn" data-action="oral-reset-timer">Reset</button>
              <a class="action-btn" href="#/topic/${topic.id}">Abrir tema</a>
            </div>
          </div>
        </article>

        <aside class="flashcard-controls">
          <label class="select-row">
            Tema oral
            <select data-oral-control="topic">
              ${renderOralTopicOptions(topic.id)}
            </select>
          </label>
          <div class="study-panel">
            <h3>Checklist de mesa</h3>
            ${renderTopicStatusControls(topic.id)}
            <button class="small-btn" data-action="review-topic" data-topic="${topic.id}" data-source="oral">Marcar repasado hoy</button>
            <div class="checklist">
              ${oralChecklist(topic).map((item) => `<label class="check-item"><input type="checkbox"> <span>${escapeHTML(item)}</span></label>`).join("")}
            </div>
          </div>
          <div class="study-panel">
            <h3>Ruta relacionada</h3>
            ${related.map(renderMiniTopic).join("") || `<p>Este tema no tiene links relacionados detectados.</p>`}
          </div>
        </aside>
      </div>
    </section>

    <section class="hero-panel">
      <h2>Linea de interrogatorio</h2>
      <div class="oral-timeline">
        ${steps.map((item, index) => renderOralStep(item, index)).join("")}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Repreguntas que pueden aparecer</h2>
      <div class="repreguntas-list">
        ${real.map(renderRepregunta).join("") || `<div class="mini-card"><p>No hay repreguntas curadas especificas; usa las flashcards automaticas del tema.</p></div>`}
      </div>
    </section>
  `;
  setStatus(`Oral 40 min · ${topic.code} · ${formatDuration(elapsed)}`);
  updateOralTimerDOM();
  focusContent();
}

function renderOralTopicOptions(activeId) {
  return state.topics
    .filter((topic) => topic.kind !== "Apx")
    .map((topic) => `<option value="${topic.id}" ${topic.id === activeId ? "selected" : ""}>${topic.id} ${escapeHTML(topic.title)}</option>`)
    .join("");
}

function renderOralStep(step, index) {
  return `
    <button class="oral-step ${index === state.oral.stepIndex ? "is-active" : ""}" data-action="${index === state.oral.stepIndex ? "oral-reveal" : "oral-jump"}" data-step="${index}">
      <span class="oral-minute">${escapeHTML(step.minute)}</span>
      <span>
        <strong>${escapeHTML(step.phase)}</strong>
        <span class="topic-sub">${escapeHTML(step.question)}</span>
      </span>
    </button>
  `;
}

function renderFlashcards() {
  const cards = filteredCards();
  if (!cards.length) {
    el.content.innerHTML = `
      <section class="flashcard-shell">
        <h2>Flashcards</h2>
        ${renderCardFilters()}
        <div class="empty-state"><p>No hay cards para esos filtros.</p></div>
      </section>
    `;
    setStatus("Flashcards sin resultados");
    focusContent();
    return;
  }

  if (!state.currentCardId || !cards.some((card) => card.id === state.currentCardId)) {
    state.currentCardId = cards[0].id;
  }

  const card = cards.find((item) => item.id === state.currentCardId) || cards[0];
  const topic = state.topicById.get(card.topic);
  const stats = state.progress.cards[card.id] || { good: 0, bad: 0 };
  const memory = topic ? topicMemory(topic.id) : {};
  const review = topic ? topicReviewState(topic.id) : { labelHTML: "Sin tema", className: "" };
  const position = cards.findIndex((item) => item.id === card.id) + 1;

  el.content.innerHTML = `
    <section class="flashcard-shell">
      <h2>Flashcards</h2>
      <p>Practica activo: responde en voz alta antes de revelar. La gracia es simular como te van apretando en el oral.</p>
      <div class="flashcard-board">
        <article class="flashcard-front">
          <div>
            <div class="card-meta">
              ${position}/${cards.length} · ${escapeHTML(card.type === "real" ? "repregunta real" : "card automatica")} ·
              <a href="#/topic/${card.topic}">${escapeHTML(card.topic)} ${escapeHTML(card.topicTitle)}</a>
            </div>
            <h2>${escapeHTML(card.question)}</h2>
            <div class="repregunta-tagline">${card.tags.map((tag) => `<span class="pill">${escapeHTML(tag)}</span>`).join("")}</div>
            <div class="answer-box ${state.answerVisible ? "is-visible" : ""}">
              ${renderMarkdown(card.answer)}
            </div>
          </div>
          <div class="card-actions">
            <button class="action-btn primary" data-action="show-answer">Mostrar respuesta</button>
            <button class="rating-btn good" data-action="rate-card" data-value="good">Bien</button>
            <button class="rating-btn bad" data-action="rate-card" data-value="bad">Mal</button>
            <button class="action-btn" data-action="next-card">Siguiente</button>
          </div>
        </article>
        <aside class="flashcard-controls">
          ${renderCardFilters()}
          <div class="study-panel">
            <h3>Progreso de esta card</h3>
            <p>Bien: ${stats.good || 0}<br>Mal: ${stats.bad || 0}</p>
            ${topic ? `<a class="small-btn" href="#/topic/${topic.id}">Abrir tema</a>` : ""}
          </div>
          ${
            topic
              ? `<div class="study-panel">
                  <h3>Memoria del tema</h3>
                  <p>Estado: ${escapeHTML(statusLabel(topicStatus(topic.id)))}<br>Ultimo repaso: ${escapeHTML(formatDate(memory.lastReviewedAt))}<br>Proximo: ${review.labelHTML}<br>Cards buenas/malas: ${memory.cardGood || 0}/${memory.cardBad || 0}</p>
                  <button class="small-btn" data-action="review-topic" data-topic="${topic.id}" data-source="flashcard">Marcar tema repasado</button>
                </div>`
              : ""
          }
          <div class="study-panel">
            <h3>Metodo</h3>
            <p>Primero responde como si estuvieras frente a cirujano, anestesista o urologo. Al marcar Bien/Mal, esto tambien actualiza el repaso del tema.</p>
          </div>
        </aside>
      </div>
    </section>
  `;
  setStatus(`Flashcards · ${cards.length} disponibles`);
  focusContent();
}

function renderCardFilters() {
  const areas = unique(state.cards.map((card) => card.area)).sort();
  const topics = state.topics.filter((topic) => cardCountForTopic(topic.id) > 0);
  return `
    <label class="select-row">
      Area
      <select data-card-filter="area">
        <option value="all">Todas</option>
        ${areas.map((area) => `<option value="${escapeAttr(area)}" ${state.cardFilters.area === area ? "selected" : ""}>${escapeHTML(area)}</option>`).join("")}
      </select>
    </label>
    <label class="select-row">
      Tipo
      <select data-card-filter="type">
        <option value="all">Todas</option>
        <option value="real" ${state.cardFilters.type === "real" ? "selected" : ""}>Repreguntas reales</option>
        <option value="auto" ${state.cardFilters.type === "auto" ? "selected" : ""}>Automaticas del resumen</option>
      </select>
    </label>
    <label class="select-row">
      Tema
      <select data-card-filter="topic">
        <option value="all">Todos</option>
        ${topics
          .map(
            (topic) =>
              `<option value="${topic.id}" ${state.cardFilters.topic === topic.id ? "selected" : ""}>${topic.id} ${escapeHTML(topic.title)}</option>`,
          )
          .join("")}
      </select>
    </label>
  `;
}

function renderRepreguntas() {
  const query = normalizeSearch(state.query);
  const cards = state.realCards.filter((card) => {
    if (!query) return true;
    return normalizeSearch(`${card.question} ${card.answer} ${card.tags.join(" ")} ${card.topic} ${card.topicTitle}`).includes(query);
  });

  el.content.innerHTML = `
    <section class="repreguntas-shell">
      <h2>Repreguntas tipo comision</h2>
      <p>Este banco esta curado para lo que aparece una y otra vez en pretitulos: anatomia aplicable, clasificaciones, porcentajes/umbrales, dosis y conductas segun estabilidad.</p>
      <div class="repreguntas-list">
        ${cards.map(renderRepregunta).join("") || `<div class="empty-state"><p>No hay repreguntas para esa busqueda.</p></div>`}
      </div>
    </section>
  `;
  setStatus(`${cards.length} repreguntas curadas`);
  focusContent();
}

function renderProgress() {
  const entries = Object.entries(state.progress.cards);
  const totalAnswered = entries.length;
  const good = entries.reduce((sum, [, item]) => sum + (item.good || 0), 0);
  const bad = entries.reduce((sum, [, item]) => sum + (item.bad || 0), 0);
  const weak = weakestTopics();
  const topicCounts = topicStatusCounts();
  const due = dueTopics();

  el.content.innerHTML = `
    <section class="progress-shell">
      <h2>Progreso local</h2>
      <p>${escapeHTML(state.storage.message)}. Sirve para ver que temas conviene volver a apretar antes del oral.</p>
      <div class="progress-grid">
        <div class="metric"><strong>${topicCounts.read}</strong><span>temas leidos</span></div>
        <div class="metric"><strong>${topicCounts.studied}</strong><span>temas estudiados</span></div>
        <div class="metric"><strong>${topicCounts.mastered}</strong><span>temas dominados</span></div>
        <div class="metric"><strong>${due.length}</strong><span>repasos pendientes</span></div>
        <div class="metric"><strong>${totalAnswered}</strong><span>cards vistas</span></div>
        <div class="metric"><strong>${good}</strong><span>marcadas bien</span></div>
        <div class="metric"><strong>${bad}</strong><span>marcadas mal</span></div>
        <div class="metric"><strong>${state.storage.fileAvailable ? "Archivo" : "Navegador"}</strong><span>modo de memoria</span></div>
      </div>
      <div class="topic-actions">
        <button class="action-btn" data-action="clear-progress">Borrar progreso</button>
        <button class="action-btn primary" data-action="practice-due">Practicar pendiente</button>
        <a class="action-btn primary" href="#/flashcards">Seguir practicando</a>
        <button class="action-btn" data-action="export-progress">Exportar respaldo</button>
        <button class="action-btn" data-action="import-progress">Importar respaldo</button>
        <input id="progressImport" class="hidden" type="file" accept="application/json,.json" data-progress-import>
      </div>
    </section>

    <section class="hero-panel">
      <h2>Repasos pendientes</h2>
      <div class="repreguntas-list">
        ${due.slice(0, 24).map((item) => renderDueTopic(item)).join("") || `<div class="mini-card"><p>No hay repasos vencidos o para hoy.</p></div>`}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Temas marcados</h2>
      <div class="repreguntas-list">
        ${markedTopics().map(renderMarkedTopic).join("") || `<div class="mini-card"><p>Aun no has marcado temas como leidos, estudiados o dominados.</p></div>`}
      </div>
    </section>

    <section class="hero-panel">
      <h2>Temas a reforzar</h2>
      <div class="repreguntas-list">
        ${weak.length ? weak.map(renderWeakTopic).join("") : `<div class="mini-card"><p>Aun no hay suficientes respuestas marcadas como Mal.</p></div>`}
      </div>
    </section>
  `;
  setStatus("Progreso local");
  focusContent();
}

function selectedOralTopic() {
  return state.topicById.get(state.oral.topic) || state.topicById.get("M01") || state.topics[0];
}

function buildOralSteps(topic) {
  const related = relatedTopics(topic);
  const real = oralCards(topic).filter((card) => card.type === "real");
  const relatedText = related.length
    ? related.slice(0, 8).map((item) => `[[#${item.heading}|${item.code} ${item.title}]]`).join(" · ")
    : "Sin temas relacionados directos detectados.";
  const realText = real.length
    ? real.slice(0, 5).map((card) => `- **${card.question}** ${card.answer}`).join("\n")
    : "- No hay repreguntas curadas especificas para este tema; usa perlas, clasificaciones y manejo del resumen.";

  return [
    {
      minute: "0-5",
      phase: "Apertura",
      question: `Presenta ${topic.code} ${topic.title} como si te acabaran de entregar el caso.`,
      coach: "Di el sindrome, estabilidad, diagnosticos peligrosos y que dato buscarias primero.",
      answer: [
        sectionAnswer(topic, ["Resumen rapido", "Motivo de consulta y forma de presentacion"], topic.summary),
        sectionAnswer(topic, ["Sintesis oral para decir en comision", "Sintesis y razonamiento clinico"], ""),
        `\n**Links que debes tener listos:** ${relatedText}`,
      ].filter(Boolean).join("\n\n"),
    },
    {
      minute: "5-10",
      phase: "Historia dirigida",
      question: "Agota la anamnesis remota y proxima sin perder tiempo.",
      coach: "La comision busca que preguntes lo que cambia conducta, no una anamnesis eterna.",
      answer: joinSectionAnswers(topic, [
        "Anamnesis remota dirigida",
        "Anamnesis proxima",
        "Anamnesis proxima — agotar el motivo",
      ], "Si el resumen no trae una lista separada, vuelve al motivo: tiempo, progresion, sintomas asociados, comorbilidades, farmacos, cirugias previas, anticoagulantes y red flags."),
    },
    {
      minute: "10-15",
      phase: "Examen fisico",
      question: "Que examinas especificamente y que hallazgos te cambian el plan?",
      coach: "Nombra signos positivos, negativos criticos y examen que muchos olvidan.",
      answer: sectionAnswer(topic, ["Examen fisico dirigido"], "Vitales, perfusion, examen segmentario completo del foco, busqueda de sepsis/shock, examen que descarta diferenciales y red flags."),
    },
    {
      minute: "15-22",
      phase: "Diagnostico",
      question: "Ordena diferenciales, laboratorio e imagenes en secuencia defendible.",
      coach: "Explica por que pides cada examen y que haces si el paciente esta inestable.",
      answer: joinSectionAnswers(topic, [
        "Diferenciales priorizados",
        "Laboratorio inicial y que busco",
        "Laboratorio",
        "Imagenes / procedimientos y en que orden",
        "Imagenes",
        "Diagnostico",
      ], "Ordena por gravedad y probabilidad. En inestable, reanimacion y control de foco van antes que imagen elegante."),
    },
    {
      minute: "22-30",
      phase: "Manejo inicial",
      question: "Maneja al paciente segun estabilidad, con dosis cuando corresponda.",
      coach: "Esta es la parte que mas puntaje suele mover: ABC, NPO, analgesia, fluidos, antibioticos, drenaje/pabellon/UCI.",
      answer: joinSectionAnswers(topic, [
        "Manejo inicial por estabilidad",
        "Manejo inicial — asegura el 6",
        "Manejo inicial - asegura el 6",
      ], "Asegura ABC, monitor, vias, analgesia, fluidos, examenes que no retrasan, antibiotico si foco infeccioso, interconsulta precoz y destino."),
    },
    {
      minute: "30-35",
      phase: "Tratamiento definitivo",
      question: "Cierra el tratamiento definitivo, alternativas y complicaciones.",
      coach: "Di que haces hoy, que haces despues, y que complicacion vigilas.",
      answer: joinSectionAnswers(topic, [
        "Manejo definitivo — para el 7",
        "Manejo definitivo - para el 7",
        "Manejo definitivo",
        "Complicaciones y pronostico",
        "Complicaciones",
      ], "Define conducta definitiva segun etapa/gravedad: cirugia, endoscopia, drenaje, tratamiento medico, seguimiento y complicaciones esperables."),
    },
    {
      minute: "35-38",
      phase: "Clasificaciones",
      question: "Que clasificaciones, anatomia, porcentajes o umbrales te pueden exigir?",
      coach: "Aqui entran TIRADS/Bethesda, Forrest, Borrmann/Lauren, Bosniak, Cormack, Tokyo, ASGE, etc.",
      answer: joinSectionAnswers(topic, [
        "Clasificaciones que si o si hay que saber",
        "Clasificaciones",
        "Tipos",
        "GES",
        "Perlas",
        "Perlas de examen",
        "Perlas de comision",
      ], "Si el tema no trae clasificacion propia, conecta con Apx03 y Apx01: clasificaciones transversales y dosis de alto rendimiento."),
    },
    {
      minute: "38-40",
      phase: "Repreguntas finales",
      question: "Responde las repreguntas de persecucion sin salirte del foco.",
      coach: "Contesta corto, jerarquizado y vuelve siempre a conducta.",
      answer: realText,
    },
  ];
}

function oralChecklist(topic) {
  const base = [
    "Abrir con estabilidad: ABCDE, shock, sepsis, dolor, sangrado o via aerea.",
    "Nombrar diagnosticos que matan o cambian conducta inmediata.",
    "Pedir examenes con intencion: que espero encontrar y que decision cambia.",
    "Separar manejo inicial de tratamiento definitivo.",
    "Cerrar con complicaciones, seguimiento, GES o derivacion si aplica.",
  ];
  if (topic.area === "Urologia") {
    base.push("En urologia: creatinina, monorreno, fiebre/sepsis, retencion, hematuria con coagulos y cuando no forzar sonda.");
  }
  if (topic.area === "Anestesia") {
    base.push("En anestesia: ASA/MET, via aerea, ayuno, alergias, anticoagulantes, plan A-B-C-D y dosis.");
  }
  if (topic.area.includes("Cirugia") || topic.kind === "M") {
    base.push("En cirugia: NPO, analgesia, fluidos, antibioticos por foco, imagen segun estabilidad y oportunidad de pabellon.");
  }
  return base;
}

function relatedTopics(topic) {
  const ids = new Set(topic.links);
  state.topics.forEach((candidate) => {
    if (candidate.links.includes(topic.id)) ids.add(candidate.id);
  });
  ids.delete(topic.id);
  return [...ids].map((id) => state.topicById.get(id)).filter(Boolean);
}

function oralCards(topic) {
  const relatedIds = new Set(relatedTopics(topic).map((item) => item.id));
  return state.cards.filter((card) => card.topic === topic.id || relatedIds.has(card.topic));
}

function sectionAnswer(topic, names, fallback) {
  const sections = splitSections(topic.body);
  const section = pickSection(sections, names);
  return section?.content || fallback || "";
}

function joinSectionAnswers(topic, names, fallback) {
  const sections = splitSections(topic.body);
  const chunks = [];
  names.forEach((name) => {
    const section = pickSection(sections, [name]);
    if (section && !chunks.includes(section.content)) chunks.push(`### ${section.title}\n${section.content}`);
  });
  return chunks.length ? chunks.join("\n\n") : fallback;
}

function toggleOralTimer() {
  if (state.oral.running) {
    state.oral.elapsedMs = oralElapsedMs();
    state.oral.running = false;
    clearInterval(state.oral.timerId);
    state.oral.timerId = null;
    return;
  }
  state.oral.startedAt = Date.now();
  state.oral.running = true;
  clearInterval(state.oral.timerId);
  state.oral.timerId = setInterval(updateOralTimerDOM, 500);
}

function resetOralTimer() {
  clearInterval(state.oral.timerId);
  state.oral.timerId = null;
  state.oral.running = false;
  state.oral.startedAt = 0;
  state.oral.elapsedMs = 0;
}

function oralElapsedMs() {
  return state.oral.elapsedMs + (state.oral.running ? Date.now() - state.oral.startedAt : 0);
}

function updateOralTimerDOM() {
  const timer = document.querySelector("#oralTimer");
  if (timer) timer.textContent = formatDuration(oralElapsedMs());
}

function formatDuration(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = String(Math.floor(totalSeconds / 60)).padStart(2, "0");
  const seconds = String(totalSeconds % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function selectedCase() {
  return state.cases.find((item) => item.id === state.currentCaseId) || state.cases[0] || null;
}

function generateCommissionCaseIds() {
  const realFirst = state.cases.filter((item) => item.source !== "resumen por motivo");
  const pool = realFirst.length ? realFirst : state.cases;
  const surgery = pool.filter((item) => caseArea(item) === "Cirugia");
  const urology = pool.filter((item) => caseArea(item) === "Urologia");
  const anesthesia = pool.filter((item) => caseArea(item) === "Anestesia");
  const selected = [
    pickRandom(surgery) || pickRandom(pool),
    pickRandom(urology) || pickRandom(pool),
    pickRandom(anesthesia) || pickRandom(pool),
  ].filter(Boolean);
  return unique(selected.map((item) => item.id));
}

function caseArea(item) {
  const primary = state.topicById.get(item.topic);
  if (primary?.area === "Anestesia") return "Anestesia";
  if (primary?.area === "Urologia") return "Urologia";
  const linked = [item.topic, ...(item.linkedTopics || [])].map((id) => state.topicById.get(id)).filter(Boolean);
  if (linked.some((topic) => topic.area === "Anestesia")) return "Anestesia";
  if ((item.title + item.stem).toLowerCase().includes("urolog")) return "Urologia";
  return "Cirugia";
}

function filteredCases() {
  const query = normalizeSearch(state.query);
  if (!query) return state.cases;
  return state.cases.filter((item) => {
    const linkedText = item.linkedTopics.map((id) => state.topicById.get(id)?.title || id).join(" ");
    return normalizeSearch(`${item.title} ${item.stem} ${item.source} ${item.priority} ${linkedText} ${item.mustAsk.join(" ")} ${item.mustSay.join(" ")} ${item.repreguntas.join(" ")}`).includes(query);
  });
}

function approvalRubric(topic) {
  const area = topic.area || inferArea(topic.topic || "");
  const items = [
    "Parte por estabilidad y define si hay urgencia vital.",
    "Agota el motivo con preguntas que cambian conducta.",
    "Hace examen dirigido y no olvida el foco barato que la comision castiga.",
    "Plantea 3-5 diferenciales priorizados, no una lista al azar.",
    "Pide examenes en orden y justifica que decision cambia cada uno.",
    "Separa manejo inicial de tratamiento definitivo.",
  ];
  if (area === "Urologia") items.push("Distingue obstruccion infectada, hematuria tumoral, trauma uretral y retencion con coagulos.");
  if (area === "Anestesia") items.push("Nombra via aerea, ASA/MET, ayuno, alergias, anticoagulantes, plan de rescate y dosis.");
  if (area === "Cirugia" || area.includes("Cirugia")) items.push("Menciona NPO, analgesia, fluidos, antibioticos si corresponde, control de foco y oportunidad de pabellon.");
  items.push("Cierra con complicaciones, GES/derivacion y errores que evitaria.");
  return items;
}

function sectionBullets(topic, names) {
  const sections = splitSections(topic.body);
  const out = [];
  names.forEach((name) => {
    const section = pickSection(sections, [name]);
    if (!section) return;
    const bullets = bulletItems(section.content);
    if (bullets.length) out.push(...bullets);
    if (!bullets.length) out.push(trimText(section.content, 260));
  });
  return unique(out.filter(Boolean));
}

function likelyPathologiesForMotivo(topic) {
  const text = normalizeSearch(topic.plain);
  return state.topics
    .filter((candidate) => candidate.kind === "P")
    .map((candidate) => {
      const titleWords = normalizeSearch(candidate.title).split(" ").filter((word) => word.length > 4);
      const score = titleWords.reduce((sum, word) => sum + (text.includes(word) ? 1 : 0), 0);
      return { id: candidate.id, score };
    })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .map((item) => item.id);
}

function blueprintPriorityForTopic(topicId) {
  const direct = EXAM_BLUEPRINT.find((item) => item.topics.includes(topicId));
  if (direct) return `top ${direct.rank}`;
  const topic = state.topicById.get(topicId);
  const linked = topic?.links || [];
  const viaLinked = EXAM_BLUEPRINT.find((item) => linked.some((id) => item.topics.includes(id)));
  return viaLinked ? `top ${viaLinked.rank}` : "cobertura";
}

function visibleTopics() {
  const query = normalizeSearch(state.query);
  return state.topics.filter((topic) => {
    const matchesFilter = state.filter === "all" || topic.kind === state.filter;
    const matchesQuery = !query || normalizeSearch(topic.plain).includes(query);
    return matchesFilter && matchesQuery;
  });
}

function filteredCards() {
  return state.cards.filter((card) => {
    const areaOk = state.cardFilters.area === "all" || card.area === state.cardFilters.area;
    const typeOk = state.cardFilters.type === "all" || card.type === state.cardFilters.type;
    const topicOk = state.cardFilters.topic === "all" || card.topic === state.cardFilters.topic;
    return areaOk && typeOk && topicOk;
  });
}

function randomTopicCandidates() {
  const visible = visibleTopics();
  const notMasteredVisible = visible.filter((topic) => topicStatus(topic.id) !== "mastered");
  if (notMasteredVisible.length) return notMasteredVisible;
  const notMastered = state.topics.filter((topic) => topicStatus(topic.id) !== "mastered");
  return notMastered.length ? notMastered : visible;
}

function randomCardCandidates() {
  const cardIsAvailable = (card) => !card.topic || topicStatus(card.topic) !== "mastered";
  const filtered = filteredCards().filter(cardIsAvailable);
  if (filtered.length) return filtered;
  const global = state.cards.filter(cardIsAvailable);
  return global.length ? global : filteredCards();
}

function nextCard() {
  const cards = filteredCards();
  if (!cards.length) return;
  const index = cards.findIndex((card) => card.id === state.currentCardId);
  const nextIndex = index === -1 ? 0 : (index + 1) % cards.length;
  state.currentCardId = cards[nextIndex].id;
  state.answerVisible = false;
}

function currentTopicId() {
  return (location.hash.match(/^#\/topic\/([^/]+)$/) || [])[1] || "";
}

function pushTopicTrail(topicId) {
  if (!topicId || !state.topicById.has(topicId)) return;
  if (state.topicTrail.at(-1) === topicId) return;
  state.topicTrail = state.topicTrail.filter((id) => id !== topicId).concat(topicId).slice(-12);
  saveTopicTrail();
}

function goBackTopicTrail() {
  const previousId = state.topicTrail.pop();
  saveTopicTrail();
  if (!previousId || !state.topicById.has(previousId)) return;
  state.peekTopicId = null;
  location.hash = `#/topic/${previousId}`;
}

function openTrailTopic(topicId) {
  if (!topicId || !state.topicById.has(topicId)) return;
  state.topicTrail = state.topicTrail.filter((id) => id !== topicId);
  saveTopicTrail();
  state.peekTopicId = null;
  location.hash = `#/topic/${topicId}`;
}

function openPeekTopic(topicId) {
  if (!topicId || !state.topicById.has(topicId) || topicId === currentTopicId()) return;
  state.peekTopicId = topicId;
  route();
}

function closePeekTopic() {
  state.peekTopicId = null;
  route();
}

function openPeekTopicAsMain(topicId) {
  if (!topicId || !state.topicById.has(topicId)) return;
  pushTopicTrail(currentTopicId());
  state.peekTopicId = null;
  location.hash = `#/topic/${topicId}`;
}

function loadTopicTrail() {
  try {
    const stored = JSON.parse(sessionStorage.getItem("pretituloTopicTrail") || "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function saveTopicTrail() {
  sessionStorage.setItem("pretituloTopicTrail", JSON.stringify(state.topicTrail));
}

function toggleSidebar() {
  state.sidebarCollapsed = !state.sidebarCollapsed;
  localStorage.setItem("pretituloSidebarCollapsed", String(state.sidebarCollapsed));
  applyLayoutState();
}

function applyLayoutState() {
  document.body.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
  if (el.sidebarToggle) {
    el.sidebarToggle.textContent = state.sidebarCollapsed ? "Mostrar menú" : "Ocultar menú";
  }
}

function openFirstDueTopic() {
  const due = dueTopics();
  const firstDue = due[0]?.topic;
  if (!firstDue) {
    location.hash = "#/progreso";
    return;
  }
  state.cardFilters.topic = firstDue.id;
  state.cardFilters.area = "all";
  state.cardFilters.type = "all";
  state.currentCardId = filteredCards()[0]?.id || null;
  state.answerVisible = false;
  location.hash = "#/flashcards";
  renderFlashcards();
}

function rateCard(value) {
  const cardId = state.currentCardId;
  if (!cardId) return;
  const card = state.cards.find((item) => item.id === cardId);
  const record = state.progress.cards[cardId] || { good: 0, bad: 0, last: "" };
  if (value === "good") record.good += 1;
  if (value === "bad") record.bad += 1;
  record.last = new Date().toISOString();
  state.progress.cards[cardId] = record;
  state.progress.sessions.push({ cardId, value, at: record.last });
  state.progress.sessions = state.progress.sessions.slice(-300);
  if (card?.topic) updateTopicFromCard(card.topic, value);
  saveProgress();
}

function cardsForTopic(topicId) {
  return state.cards.filter((card) => card.topic === topicId);
}

function cardCountForTopic(topicId) {
  return cardsForTopic(topicId).length;
}

function recentCards() {
  return Object.entries(state.progress.cards)
    .filter(([, record]) => record.last)
    .sort((a, b) => new Date(b[1].last) - new Date(a[1].last))
    .map(([cardId, record]) => ({ card: state.cards.find((item) => item.id === cardId), record }))
    .filter((item) => item.card);
}

function weakestTopics() {
  const byTopic = new Map();
  Object.entries(state.progress.cards).forEach(([cardId, record]) => {
    const card = state.cards.find((item) => item.id === cardId);
    if (!card || !record.bad) return;
    const current = byTopic.get(card.topic) || { bad: 0, good: 0, topic: state.topicById.get(card.topic) };
    current.bad += record.bad || 0;
    current.good += record.good || 0;
    byTopic.set(card.topic, current);
  });
  return [...byTopic.values()]
    .filter((item) => item.topic)
    .sort((a, b) => b.bad - a.bad)
    .slice(0, 8);
}

function setTopicStatus(topicId, status) {
  if (!topicId || !state.topicById.has(topicId)) return;
  const now = new Date().toISOString();
  if (status === "pending") {
    state.progress.topics[topicId] = {
      ...topicMemory(topicId),
      status: "pending",
      updatedAt: now,
      lastReviewedAt: "",
      dueAt: "",
    };
  } else {
    const previous = topicMemory(topicId);
    state.progress.topics[topicId] = {
      ...previous,
      status,
      updatedAt: now,
      lastReviewedAt: previous.lastReviewedAt || now,
      dueAt: nextDueAt(status, previous.lastReviewedAt || now),
    };
  }
  saveProgress();
}

function topicStatus(topicId) {
  return state.progress.topics?.[topicId]?.status || "pending";
}

function statusLabel(status) {
  if (status === "read") return "Leido";
  if (status === "studied") return "Estudiado";
  if (status === "mastered") return "Dominado";
  return "Pendiente";
}

function topicStatusCounts() {
  const counts = { pending: 0, read: 0, studied: 0, mastered: 0 };
  state.topics.forEach((topic) => {
    counts[topicStatus(topic.id)] += 1;
  });
  return counts;
}

function markedTopics() {
  return state.topics.filter((topic) => topicStatus(topic.id) !== "pending");
}

function appendixTopics() {
  return ["Apx01", "Apx02", "Apx03", "Apx04"].map((id) => state.topicById.get(id)).filter(Boolean);
}

function topicMemory(topicId) {
  const memory = state.progress.topics?.[topicId] || {};
  return {
    status: memory.status || "pending",
    updatedAt: memory.updatedAt || "",
    lastReviewedAt: memory.lastReviewedAt || "",
    dueAt: memory.dueAt || "",
    reviewCount: memory.reviewCount || 0,
    cardGood: memory.cardGood || 0,
    cardBad: memory.cardBad || 0,
    oralCount: memory.oralCount || 0,
    caseCount: memory.caseCount || 0,
  };
}

function updateTopicFromCard(topicId, value) {
  if (!state.topicById.has(topicId)) return;
  const now = new Date().toISOString();
  const memory = topicMemory(topicId);
  const cardGood = memory.cardGood + (value === "good" ? 1 : 0);
  const cardBad = memory.cardBad + (value === "bad" ? 1 : 0);
  const nextStatus = memory.status === "pending" ? (value === "good" ? "studied" : "read") : memory.status;
  state.progress.topics[topicId] = {
    ...memory,
    status: nextStatus,
    updatedAt: now,
    lastReviewedAt: now,
    dueAt: nextDueAt(nextStatus, now, value),
    reviewCount: memory.reviewCount + 1,
    cardGood,
    cardBad,
  };
}

function markTopicReviewed(topicId, source = "manual") {
  if (!state.topicById.has(topicId)) return;
  const now = new Date().toISOString();
  const memory = topicMemory(topicId);
  const nextStatus = memory.status === "pending" ? "studied" : memory.status;
  state.progress.topics[topicId] = {
    ...memory,
    status: nextStatus,
    updatedAt: now,
    lastReviewedAt: now,
    dueAt: nextDueAt(nextStatus, now),
    reviewCount: memory.reviewCount + 1,
    oralCount: memory.oralCount + (source === "oral" ? 1 : 0),
    caseCount: memory.caseCount + (source === "case" ? 1 : 0),
  };
  saveProgress();
}

function emptyProgress() {
  return { cards: {}, sessions: [], topics: {} };
}

function normalizeProgress(input) {
  return {
    cards: input?.cards && typeof input.cards === "object" ? input.cards : {},
    sessions: Array.isArray(input?.sessions) ? input.sessions.slice(-300) : [],
    topics: input?.topics && typeof input.topics === "object" ? input.topics : {},
  };
}

async function hydrateProgressFromFile() {
  try {
    const response = await fetch(PROGRESS_API, { cache: "no-store", headers: { accept: "application/json" } });
    if (!response.ok) throw new Error("Servidor sin API de progreso");
    const fileProgress = normalizeProgress(await response.json());
    state.progress = mergeProgress(normalizeProgress(state.progress), fileProgress);
    state.storage.fileAvailable = true;
    state.storage.message = "Memoria guardada en archivo progress.json y respaldada en este navegador";
    saveProgress({ remote: true, immediate: true });
  } catch {
    state.storage.fileAvailable = false;
    state.storage.message = "Memoria guardada solo en este navegador; abre con start.sh para respaldo en archivo";
  }
}

function mergeProgress(local, remote) {
  const merged = emptyProgress();
  const cardIds = new Set([...Object.keys(local.cards || {}), ...Object.keys(remote.cards || {})]);
  cardIds.forEach((cardId) => {
    const a = local.cards?.[cardId] || {};
    const b = remote.cards?.[cardId] || {};
    merged.cards[cardId] = {
      good: Math.max(a.good || 0, b.good || 0),
      bad: Math.max(a.bad || 0, b.bad || 0),
      last: latestISO(a.last, b.last),
    };
  });

  const sessionMap = new Map();
  [...(remote.sessions || []), ...(local.sessions || [])].forEach((session) => {
    if (!session?.cardId || !session?.at) return;
    sessionMap.set(`${session.cardId}|${session.value}|${session.at}`, session);
  });
  merged.sessions = [...sessionMap.values()].sort((a, b) => new Date(a.at) - new Date(b.at)).slice(-300);

  const topicIds = new Set([...Object.keys(local.topics || {}), ...Object.keys(remote.topics || {})]);
  topicIds.forEach((topicId) => {
    merged.topics[topicId] = mergeTopicMemory(local.topics?.[topicId], remote.topics?.[topicId]);
  });
  return merged;
}

function mergeTopicMemory(local, remote) {
  const a = local || {};
  const b = remote || {};
  const bIsNewer = new Date(b.updatedAt || b.lastReviewedAt || 0) > new Date(a.updatedAt || a.lastReviewedAt || 0);
  const base = bIsNewer ? { ...a, ...b } : { ...b, ...a };
  return {
    ...base,
    lastReviewedAt: latestISO(a.lastReviewedAt, b.lastReviewedAt),
    updatedAt: latestISO(a.updatedAt, b.updatedAt),
    cardGood: Math.max(a.cardGood || 0, b.cardGood || 0),
    cardBad: Math.max(a.cardBad || 0, b.cardBad || 0),
    reviewCount: Math.max(a.reviewCount || 0, b.reviewCount || 0),
    oralCount: Math.max(a.oralCount || 0, b.oralCount || 0),
    caseCount: Math.max(a.caseCount || 0, b.caseCount || 0),
  };
}

function latestISO(a, b) {
  if (!a) return b || "";
  if (!b) return a || "";
  return new Date(a) >= new Date(b) ? a : b;
}

function scheduleProgressFileSave(immediate = false) {
  if (progressSaveTimer) clearTimeout(progressSaveTimer);
  if (immediate) {
    saveProgressToFile();
    return;
  }
  progressSaveTimer = setTimeout(saveProgressToFile, 250);
}

async function saveProgressToFile() {
  try {
    const response = await fetch(PROGRESS_API, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(normalizeProgress(state.progress)),
    });
    if (!response.ok) throw new Error("No se pudo guardar progress.json");
    state.storage.fileAvailable = true;
    state.storage.lastSavedAt = new Date().toISOString();
    state.storage.message = "Memoria guardada en archivo progress.json y respaldada en este navegador";
  } catch {
    state.storage.fileAvailable = false;
    state.storage.message = "Memoria guardada solo en este navegador; abre con start.sh para respaldo en archivo";
  }
}

function exportProgress() {
  const date = new Date().toISOString().slice(0, 10);
  const payload = {
    app: "plataforma-pretitulos",
    exportedAt: new Date().toISOString(),
    progress: normalizeProgress(state.progress),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `progreso-pretitulos-${date}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function importProgress(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(String(reader.result || "{}"));
      const imported = parsed.progress || parsed;
      state.progress = normalizeProgress(imported);
      saveProgress();
      renderSidebar();
      renderProgress();
      alert("Progreso importado correctamente.");
    } catch {
      alert("No pude importar ese respaldo. Revisa que sea el JSON exportado por la plataforma.");
    }
  };
  reader.readAsText(file);
}

function nextDueAt(status, fromISO, outcome = "good") {
  const start = fromISO ? new Date(fromISO) : new Date();
  const days = outcome === "bad" ? 1 : status === "mastered" ? 14 : status === "studied" ? 7 : status === "read" ? 3 : 2;
  start.setDate(start.getDate() + days);
  return start.toISOString();
}

function topicReviewState(topicId) {
  const memory = topicMemory(topicId);
  if (!memory.lastReviewedAt) {
    return { state: "new", className: "is-new", labelHTML: `<span class="new-label">Sin repaso</span>` };
  }
  const due = memory.dueAt ? new Date(memory.dueAt) : new Date(nextDueAt(memory.status, memory.lastReviewedAt));
  const now = new Date();
  const diffDays = Math.ceil((due - now) / 86400000);
  if (diffDays < 0) return { state: "overdue", className: "is-overdue", labelHTML: `<span class="overdue-label">Vencido hace ${Math.abs(diffDays)} d</span>` };
  if (diffDays === 0) return { state: "due", className: "is-due", labelHTML: `<span class="due-label">Repasar hoy</span>` };
  if (diffDays <= 2) return { state: "soon", className: "is-due", labelHTML: `<span class="due-label">En ${diffDays} d</span>` };
  return { state: "ok", className: "", labelHTML: `En ${diffDays} d` };
}

function dueTopics() {
  return state.topics
    .map((topic) => ({ topic, review: topicReviewState(topic.id), memory: topicMemory(topic.id) }))
    .filter((item) => item.review.state === "new" || item.review.state === "overdue" || item.review.state === "due")
    .sort((a, b) => reviewSortWeight(a.review.state) - reviewSortWeight(b.review.state) || (a.memory.dueAt || "").localeCompare(b.memory.dueAt || ""));
}

function reviewSortWeight(stateName) {
  if (stateName === "overdue") return 0;
  if (stateName === "due") return 1;
  if (stateName === "new") return 2;
  return 3;
}

function countByKind() {
  return state.topics.reduce(
    (acc, topic) => {
      acc[topic.kind] += 1;
      return acc;
    },
    { M: 0, P: 0, Apx: 0 },
  );
}

function renderMiniTopic(topic) {
  const status = topicStatus(topic.id);
  const review = topicReviewState(topic.id);
  return `
    <a class="mini-card status-${status} ${review.className}" href="#/topic/${topic.id}" data-topic-link="${topic.id}">
      <strong>${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</strong>
      <p>${escapeHTML(statusLabel(status))} · ${review.labelHTML} · ${escapeHTML(topic.area)} · ${cardCountForTopic(topic.id)} cards</p>
    </a>
  `;
}

function renderMiniCard(card) {
  return `
    <div class="mini-card">
      <strong>${escapeHTML(card.question)}</strong>
      <p>${escapeHTML(trimText(card.answer, 170))}</p>
    </div>
  `;
}

function renderRepregunta(card) {
  return `
    <article class="repregunta-item">
      <strong>${escapeHTML(card.question)}</strong>
      <p>${escapeHTML(card.answer)}</p>
      <div class="repregunta-tagline">
        <a class="pill" href="#/topic/${card.topic}" data-topic-link="${card.topic}">${escapeHTML(card.topic)} ${escapeHTML(card.topicTitle)}</a>
        <span class="pill">${escapeHTML(card.area)}</span>
        ${card.tags.map((tag) => `<span class="pill">${escapeHTML(tag)}</span>`).join("")}
      </div>
      <div class="repregunta-actions">
        <button class="small-btn" data-action="practice-topic" data-topic="${card.topic}">Practicar tema</button>
      </div>
    </article>
  `;
}

function renderRecentCard(item) {
  return `
    <div class="mini-card">
      <strong>${escapeHTML(item.card.topic)} · ${escapeHTML(item.card.question)}</strong>
      <p>Bien: ${item.record.good || 0} · Mal: ${item.record.bad || 0}</p>
    </div>
  `;
}

function renderWeakTopic(item) {
  return `
    <a class="mini-card" href="#/topic/${item.topic.id}" data-topic-link="${item.topic.id}">
      <strong>${escapeHTML(item.topic.code)} ${escapeHTML(item.topic.title)}</strong>
      <p>Mal: ${item.bad} · Bien: ${item.good}</p>
    </a>
  `;
}

function renderMarkedTopic(topic) {
  const status = topicStatus(topic.id);
  const review = topicReviewState(topic.id);
  return `
    <a class="mini-card status-${status} ${review.className}" href="#/topic/${topic.id}" data-topic-link="${topic.id}">
      <strong>${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</strong>
      <p>${escapeHTML(statusLabel(status))} · ${review.labelHTML} · ${escapeHTML(topic.area)} · ${cardCountForTopic(topic.id)} cards</p>
    </a>
  `;
}

function renderDueTopic(item) {
  const topic = item.topic;
  const status = topicStatus(topic.id);
  return `
    <a class="mini-card status-${status} ${item.review.className}" href="#/topic/${topic.id}" data-topic-link="${topic.id}">
      <strong>${escapeHTML(topic.code)} ${escapeHTML(topic.title)}</strong>
      <p>${escapeHTML(statusLabel(status))} · ${item.review.labelHTML} · ultimo: ${escapeHTML(formatDate(item.memory.lastReviewedAt))}</p>
    </a>
  `;
}

function renderBlueprintItem(item) {
  const topics = item.topics.map((id) => state.topicById.get(id)).filter(Boolean);
  return `
    <div class="mini-card">
      <strong>${item.rank}. ${escapeHTML(item.title)}</strong>
      <p>${item.mentions} menciones · ${item.pages || "varias"} paginas · ${item.sources || "varias"} fuentes</p>
      <div class="repregunta-tagline">
        ${topics.slice(0, 5).map((topic) => `<a class="pill" href="#/topic/${topic.id}" data-topic-link="${topic.id}">${topic.id}</a>`).join("")}
      </div>
    </div>
  `;
}

function renderMarkdown(markdown) {
  if (!markdown) return "";
  const lines = markdown.split(/\r?\n/);
  const output = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^####\s+/.test(line)) {
      output.push(`<h4>${formatInline(line.replace(/^####\s+/, ""))}</h4>`);
      i += 1;
      continue;
    }

    if (/^###\s+/.test(line)) {
      output.push(`<h3>${formatInline(line.replace(/^###\s+/, ""))}</h3>`);
      i += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const block = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        block.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      output.push(`<blockquote>${block.map(formatInline).join("<br>")}</blockquote>`);
      continue;
    }

    if (isTableLine(line)) {
      const tableLines = [];
      while (i < lines.length && isTableLine(lines[i])) {
        tableLines.push(lines[i]);
        i += 1;
      }
      output.push(renderTable(tableLines));
      continue;
    }

    if (/^\s*-\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*-\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*-\s+/, ""));
        i += 1;
      }
      output.push(`<ul>${items.map((item) => `<li>${formatInline(item)}</li>`).join("")}</ul>`);
      continue;
    }

    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ""));
        i += 1;
      }
      output.push(`<ol>${items.map((item) => `<li>${formatInline(item)}</li>`).join("")}</ol>`);
      continue;
    }

    const para = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^#{3,4}\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i]) &&
      !/^\s*-\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !isTableLine(lines[i])
    ) {
      para.push(lines[i].trim());
      i += 1;
    }
    output.push(`<p>${formatInline(para.join(" "))}</p>`);
  }

  return output.join("");
}

function renderTable(lines) {
  const rows = lines
    .filter((line) => !/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line))
    .map((line) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
  if (!rows.length) return "";
  const [head, ...body] = rows;
  return `
    <table>
      <thead><tr>${head.map((cell) => `<th>${formatInline(cell)}</th>`).join("")}</tr></thead>
      <tbody>${body.map((row) => `<tr>${row.map((cell) => `<td>${formatInline(cell)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table>
  `;
}

function formatInline(raw) {
  const links = [];
  let text = String(raw).replace(/\[\[#([^|\]]+)(?:\|([^\]]+))?\]\]/g, (_, target, label) => {
    const id = resolveTopicId(target);
    const display = label || target;
    const html = id
      ? `<span class="inline-topic-link"><a href="#/topic/${id}" data-topic-link="${id}">${escapeHTML(display)}</a><button class="peek-link" data-action="peek-topic" data-topic="${id}" title="Abrir en vista lateral" aria-label="Abrir ${escapeAttr(display)} en vista lateral">[]</button></span>`
      : `<span>${escapeHTML(display)}</span>`;
    links.push(html);
    return `@@WIKILINK_${links.length - 1}@@`;
  });

  text = escapeHTML(text)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, label, url) => `<a href="${escapeAttr(url)}" target="_blank" rel="noreferrer">${label}</a>`);

  links.forEach((html, index) => {
    text = text.replace(`@@WIKILINK_${index}@@`, html);
  });
  return text;
}

function resolveTopicId(target) {
  const clean = String(target).replace(/^#/, "").trim();
  return state.headingToId.get(normalizeHeading(clean)) || null;
}

function splitSections(markdown) {
  const lines = markdown.split(/\r?\n/);
  const sections = [];
  let current = null;

  lines.forEach((line) => {
    const match = line.match(/^###\s+(.+)$/);
    if (match) {
      if (current) sections.push(current);
      current = { title: match[1].trim(), content: "" };
      return;
    }
    if (current) current.content += `${line}\n`;
  });
  if (current) sections.push(current);
  return sections.map((section) => ({ ...section, content: section.content.trim() })).filter((section) => section.content);
}

function pickSection(sections, names) {
  return sections.find((section) => names.some((name) => normalizeHeading(section.title).includes(normalizeHeading(name))));
}

function extractSection(markdown, name) {
  const sections = splitSections(markdown);
  return pickSection(sections, [name])?.content || "";
}

function firstParagraph(markdown) {
  return markdown
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .find((chunk) => chunk && !chunk.startsWith("**Motivos") && !chunk.startsWith("|")) || "";
}

function bulletItems(markdown) {
  return markdown
    .split(/\r?\n/)
    .map((line) => line.match(/^\s*-\s+(.+)$/)?.[1])
    .filter(Boolean);
}

function compactAnswer(markdown) {
  const text = markdown.trim();
  if (text.length <= 900) return text;
  return `${text.slice(0, 900).replace(/\s+\S*$/, "")}...`;
}

function stripMarkdown(markdown) {
  return markdown
    .replace(/\[\[#([^|\]]+)\|([^\]]+)\]\]/g, "$2")
    .replace(/\[\[#([^\]]+)\]\]/g, "$1")
    .replace(/[`*_>#|]/g, " ")
    .replace(/\[(.*?)\]\((.*?)\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function inferArea(code) {
  if (code.startsWith("Apx")) return code === "Apx01" ? "Dosis" : code === "Apx03" ? "Clasificaciones" : "Apéndices";
  const n = Number(code.slice(1));
  if (code.startsWith("M")) {
    if (n >= 37 && n <= 46) return "Urologia";
    if (n >= 47) return "Anestesia";
    if ([19, 20, 32, 33].includes(n)) return "Trauma y urgencias";
    if ([23, 24, 27].includes(n)) return "Vascular";
    if ([4, 11, 25, 35].includes(n)) return "Cabeza-cuello, mama y piel";
    return "Cirugia";
  }
  if (code.startsWith("P")) {
    if (n >= 47 && n <= 55) return "Urologia";
    if (n === 57 || n === 58) return "Urologia";
    if (n === 56 || (n >= 59 && n <= 65)) return "Anestesia";
    if ([25, 26, 27, 28].includes(n)) return "Vascular";
    if ([36, 37, 38, 39, 41, 42, 44, 45].includes(n)) return "Trauma y urgencias";
    if ([30, 33, 34, 39].includes(n)) return "Cabeza-cuello, mama y piel";
    if ([66, 67].includes(n)) return "Miscelaneo";
    return "Cirugia";
  }
  return "General";
}

function labelKind(kind) {
  if (kind === "M") return "Motivo";
  if (kind === "P") return "Patologia";
  return "Apéndice";
}

function groupBy(items, getter) {
  return items.reduce((acc, item) => {
    const key = getter(item);
    acc[key] = acc[key] || [];
    acc[key].push(item);
    return acc;
  }, {});
}

function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

function pickRandom(items) {
  if (!items.length) return null;
  return items[Math.floor(Math.random() * items.length)];
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function startPeekResize(event) {
  const layout = event.target.closest(".topic-study-layout.is-peeking");
  if (!layout || state.isResizingPeek) return;
  event.preventDefault();
  state.isResizingPeek = true;
  document.body.classList.add("is-resizing-peek");
  const moveEvent = event.type === "mousedown" ? "mousemove" : "pointermove";
  const upEvent = event.type === "mousedown" ? "mouseup" : "pointerup";
  const cancelEvent = event.type === "mousedown" ? "mouseleave" : "pointercancel";

  const resize = (pointerEvent) => {
    const rect = layout.getBoundingClientRect();
    const splitterWidth = 16;
    const minPeek = Math.min(520, Math.max(360, rect.width * 0.28));
    const minMain = Math.min(560, Math.max(360, rect.width * 0.3));
    const maxPeek = Math.max(minPeek, rect.width - minMain - splitterWidth);
    const nextWidth = clamp(rect.right - pointerEvent.clientX, minPeek, maxPeek);
    state.peekWidth = Math.round(nextWidth);
    layout.style.setProperty("--peek-width", `${state.peekWidth}px`);
  };

  const stop = () => {
    state.isResizingPeek = false;
    document.body.classList.remove("is-resizing-peek");
    if (state.peekWidth) localStorage.setItem("pretituloPeekWidth", String(state.peekWidth));
    window.removeEventListener(moveEvent, resize);
    window.removeEventListener(upEvent, stop);
    window.removeEventListener(cancelEvent, stop);
  };

  resize(event);
  window.addEventListener(moveEvent, resize);
  window.addEventListener(upEvent, stop, { once: true });
  window.addEventListener(cancelEvent, stop, { once: true });
}

function normalizeHeading(value) {
  return String(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeSearch(value) {
  return normalizeHeading(value);
}

function trimText(value, max) {
  const text = stripMarkdown(value || "");
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/\s+\S*$/, "")}...`;
}

function formatDate(value) {
  if (!value) return "nunca";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "nunca";
  return date.toLocaleDateString("es-CL", { day: "2-digit", month: "2-digit" });
}

function isTableLine(line) {
  return /^\s*\|.+\|\s*$/.test(line);
}

function escapeHTML(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function escapeAttr(value) {
  return escapeHTML(value).replace(/`/g, "&#096;");
}

function loadProgress() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return normalizeProgress(stored);
  } catch {
    return emptyProgress();
  }
}

function saveProgress(options = {}) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
  if (options.remote !== false) scheduleProgressFileSave(Boolean(options.immediate));
}

function setStatus(custom) {
  if (custom) {
    el.status.textContent = custom;
    return;
  }
  const counts = countByKind();
  const dueCount = state.topics.length ? ` · ${dueTopics().length} pendientes` : "";
  el.status.textContent = `${counts.M} motivos · ${counts.P} patologias · ${state.cases.length} casos · ${state.realCards.length} repreguntas · ${state.cards.length} flashcards${dueCount}`;
}

function focusContent() {
  el.content.focus({ preventScroll: true });
}
