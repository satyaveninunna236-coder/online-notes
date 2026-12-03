// Client-side English spellchecker dictionary.
// Core words + contractions + typo rules load synchronously (~15 KB);
// Full 183k-stem lexicon loads asynchronously from /dict/en-stems.txt and caches via Workbox.

export const SHORT_WORDS = new Set(["a", "i", "am", "an", "as", "at", "be", "by", "do", "go", "he", "hi", "if", "in", "is", "it", "me", "my", "no", "of", "oh", "ok", "on", "or", "so", "to", "up", "us", "we", "act", "add", "age", "ago", "aid", "aim", "air", "all", "and", "any", "app", "arc", "are", "arm", "art", "ask", "ate", "bad", "bag", "ban", "bar", "bat", "bay", "bed", "bee", "bet", "bid", "big", "bin", "bit", "bow", "box", "boy", "bug", "bus", "but", "buy", "bye", "cab", "can", "cap", "car", "cat", "cow", "cry", "cup", "cut", "dad", "dam", "day", "den", "dew", "did", "die", "dig", "dim", "dip", "doc", "dog", "dot", "dry", "due", "dug", "ear", "eat", "egg", "ego", "end", "era", "eve", "eye", "fan", "far", "fat", "fax", "fed", "fee", "few", "fig", "fin", "fit", "fix", "fly", "fog", "for", "fox", "fry", "fun", "fur", "gap", "gas", "gel", "gem", "get", "gig", "gin", "god", "got", "gum", "gun", "guy", "gym", "had", "ham", "has", "hat", "hay", "hen", "her", "hex", "hey", "hid", "him", "hip", "his", "hit", "hog", "hop", "hot", "how", "hub", "hug", "hum", "hut", "ice", "icy", "ill", "ink", "inn", "ion", "its", "jam", "jar", "jaw", "jet", "job", "jog", "joy", "jug", "key", "kid", "kin", "kit", "lab", "lad", "lag", "lap", "law", "lax", "lay", "led", "leg", "let", "lid", "lie", "lip", "lit", "log", "lot", "low", "mad", "man", "map", "mat", "max", "may", "men", "met", "mid", "mix", "mob", "mod", "mom", "mop", "mud", "mug", "nap", "net", "new", "nil", "nod", "nor", "not", "now", "nut", "oak", "oar", "oat", "odd", "off", "oil", "old", "one", "opt", "orb", "ore", "our", "out", "owe", "owl", "own", "pad", "pal", "pan", "par", "pat", "paw", "pay", "pea", "peg", "pen", "per", "pet", "pie", "pig", "pin", "pit", "pod", "pop", "pot", "pro", "pub", "pup", "put", "rad", "rag", "ram", "ran", "rap", "rat", "raw", "ray", "red", "ref", "rep", "rib", "rid", "rig", "rim", "rip", "rob", "rod", "rot", "row", "rub", "rug", "run", "sad", "sat", "saw", "say", "sea", "see", "set", "sew", "she", "shy", "sin", "sip", "sir", "sit", "six", "ski", "sky", "sly", "sob", "sod", "son", "sow", "soy", "spa", "spy", "sub", "sue", "sum", "sun", "tab", "tag", "tan", "tap", "tar", "tax", "tea", "ten", "the", "tie", "tin", "tip", "toe", "ton", "too", "top", "tow", "toy", "try", "tub", "tug", "two", "urn", "use", "van", "vat", "vet", "via", "vow", "wag", "war", "was", "wax", "way", "web", "wed", "wet", "who", "why", "wig", "win", "wit", "woe", "wok", "won", "woo", "wow", "yak", "yam", "yap", "yaw", "yea", "yes", "yet", "you", "zap", "zen", "zip", "zoo", "api", "cli", "cpu", "css", "csv", "dev", "dns", "doc", "dom", "env", "faq", "gif", "git", "gpu", "gui", "id", "ide", "ios", "jpg", "js", "jsx", "json", "jwt", "llm", "mac", "md", "mp3", "mp4", "npm", "pdf", "php", "png", "pwa", "ram", "rgb", "rss", "sdk", "seo", "sql", "ssh", "ssl", "svg", "tcp", "ts", "tsx", "ui", "uri", "url", "usb", "ux", "xml", "zip"]);

export const CONTRACTIONS = new Set(["i'm", "i've", "i'll", "i'd", "you're", "you've", "you'll", "you'd", "he's", "he'll", "he'd", "she's", "she'll", "she'd", "it's", "it'll", "we're", "we've", "we'll", "we'd", "they're", "they've", "they'll", "they'd", "that's", "that'll", "who's", "who'll", "what's", "where's", "when's", "why's", "how's", "there's", "here's", "don't", "doesn't", "didn't", "won't", "wouldn't", "can't", "couldn't", "shouldn't", "isn't", "aren't", "wasn't", "weren't", "haven't", "hasn't", "hadn't", "mustn't", "mightn't", "needn't", "let's", "o'clock", "y'all"]);

export const CORE_WORDS_LIST = ["the", "be", "to", "of", "and", "a", "in", "that", "have", "i", "it", "for", "not", "on", "with", "he", "as", "you", "do", "at", "this", "but", "his", "by", "from", "they", "we", "say", "her", "she", "or", "an", "will", "my", "one", "all", "would", "there", "their", "what", "so", "up", "out", "if", "about", "who", "get", "which", "go", "me", "when", "make", "can", "like", "time", "no", "just", "him", "know", "take", "people", "into", "year", "your", "good", "some", "could", "them", "see", "other", "than", "then", "now", "look", "only", "come", "its", "over", "think", "also", "back", "after", "use", "two", "how", "our", "work", "first", "well", "way", "even", "new", "want", "because", "any", "these", "give", "day", "most", "us", "is", "are", "was", "were", "been", "being", "has", "had", "did", "does", "doing", "going", "gone", "went", "come", "came", "made", "making", "said", "says", "saying", "got", "getting", "took", "taken", "saw", "seen", "knew", "known", "thought", "thinking", "told", "telling", "found", "finding", "gave", "given", "felt", "feeling", "tried", "trying", "kept", "keeping", "left", "leaving", "put", "putting", "ran", "running", "brought", "bringing", "began", "begun", "beginning", "wrote", "written", "writing", "read", "reading", "spoke", "spoken", "speaking", "help", "helps", "helped", "helping", "hello", "hero", "point", "points", "pointed", "joint", "wait", "walk", "talk", "call", "ask", "answer", "move", "stay", "play", "live", "love", "hate", "keep", "hold", "turn", "stand", "sit", "lose", "fall", "grow", "seem", "mean", "thank", "sorry", "please", "welcome", "place", "world", "life", "part", "case", "fact", "group", "hand", "head", "face", "eye", "eyes", "mind", "body", "name", "number", "kind", "sort", "thing", "things", "man", "men", "woman", "women", "hour", "minute", "second", "moment", "city", "country", "state", "area", "side", "top", "front", "center", "door", "window", "table", "chair", "book", "books", "paper", "market", "tomorrow", "today", "yesterday", "tonight", "morning", "afternoon", "evening", "night", "week", "month", "year", "always", "never", "often", "sometimes", "usually", "already", "still", "soon", "later", "early", "late", "again", "together", "around", "through", "between", "under", "above", "below", "before", "during", "since", "while", "until", "although", "though", "however", "therefore", "instead", "actually", "really", "probably", "maybe", "perhaps", "especially", "immediately", "important", "necessary", "possible", "available", "different", "similar", "interesting", "helpful", "useful", "simple", "easy", "hard", "clear", "quick", "fast", "slow", "better", "best", "worse", "worst", "great", "good", "bad", "right", "wrong", "true", "false", "real", "sure", "ready", "able", "free", "open", "close", "start", "stop", "finish", "begin", "end", "continue", "change", "create", "build", "update", "delete", "remove", "edit", "save", "load", "search", "find", "check", "verify", "test", "fix", "clean", "note", "notes", "notebook", "page", "pages", "document", "documents", "folder", "folders", "file", "files", "image", "images", "table", "tables", "row", "rows", "column", "columns", "link", "links", "list", "lists", "item", "items", "text", "title", "heading", "paragraph", "sentence", "word", "words", "letter", "letters", "character", "characters", "line", "lines", "space", "spaces", "grammar", "spelling", "punctuation", "clarity", "suggestion", "suggestions", "correction", "corrections", "error", "errors", "mistake", "mistakes", "voice", "audio", "speech", "microphone", "transcript", "dictating", "dictation", "password", "passwords", "lock", "locked", "unlock", "encrypted", "offline", "online", "browser", "browsers", "website", "websites", "internet", "network", "server", "client", "database", "storage", "local", "memory", "cache", "sync", "synced", "account", "user", "users", "profile", "settings", "theme", "dark", "light", "mode", "screen", "window", "modal", "popover", "tooltip", "dropdown", "menu", "button", "icon", "toolbar", "sidebar", "header", "footer", "keyboard", "shortcut", "shortcuts", "command", "palette", "search", "fuzzy", "filter", "pin", "pinned", "share", "export", "import", "upload", "download", "copy", "paste", "undo", "redo", "bold", "italic", "underline", "strikethrough", "code", "highlight", "color", "font", "size", "family", "because", "although", "probably", "actually", "definitely", "separate", "receive", "achieve", "believe", "friend", "weird", "occurred", "calendar", "schedule", "restaurant", "environment", "government", "technology", "experience", "opportunity", "communication", "responsibility", "knowledge", "understand", "remember", "beautiful", "successful", "business", "management", "development", "engineering", "design", "product", "project", "feature", "features", "task", "tasks", "goal", "goals", "plan", "planning", "meeting", "agenda", "summary", "review", "feedback", "report", "analysis", "status", "progress", "issue", "issues", "problem", "problems", "solution", "solutions", "idea", "ideas", "thought", "thoughts", "memory", "reminder", "reminders", "shopping", "groceries", "appointment", "everybody", "everyone", "someone", "anyone", "nobody", "nothing", "everything", "something", "anything", "myself", "yourself", "himself", "herself", "itself", "ourselves", "themselves", "another", "each", "every", "both", "few", "many", "more", "much", "most", "several", "such", "own", "same", "different", "next", "last", "past", "future", "present", "home", "house", "room", "office", "school", "college", "university", "class", "study", "learn", "teach", "student", "teacher", "workplace", "company", "team", "manager", "developer", "designer", "engineer", "writer", "author", "reader", "person", "family", "friend", "friends", "parent", "parents", "child", "children", "brother", "sister", "food", "water", "coffee", "tea", "breakfast", "lunch", "dinner", "cook", "cooking", "eat", "eating", "drink", "drinking", "walk", "walking", "drive", "driving", "travel", "traveling", "trip", "flight", "hotel", "ticket", "phone", "call", "email", "message", "chat", "reply", "send", "sent", "receive", "received", "money", "price", "cost", "budget", "buy", "buying", "sell", "selling", "pay", "paid", "paying", "store", "shop", "health", "doctor", "hospital", "exercise", "sleep", "rest", "wake", "morning", "happy", "happily", "happiness", "music", "movie", "game", "games", "watch", "watching", "listen", "listening", "software", "hardware", "laptop", "desktop", "tablet", "smartphone", "iphone", "android", "macos", "windows", "linux", "chrome", "safari", "firefox", "color", "colors", "black", "white", "gray", "grey", "red", "orange", "yellow", "green", "blue", "purple", "pink", "brown", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december", "without", "within", "against", "across", "toward", "towards", "along", "among", "behind", "beside", "beyond", "scribyx", "scrybyx", "google", "vercel", "github", "react", "vite", "tailwind", "tiptap", "prosemirror", "dexie", "indexeddb", "localstorage", "prisma", "postgres", "postgresql", "express", "typescript", "javascript", "markdown", "frontend", "backend", "fullstack", "webhook", "middleware", "endpoint", "dashboard", "analytics", "checklist", "checkbox", "autosave", "todo", "todos", "workflow", "roadmap", "milestone", "brainstorm", "standup", "sprint", "backlog", "deploy", "deployed", "deployment", "login", "logout", "signup", "signin", "username", "screenshot", "screenshots", "podcast", "blog", "vlog", "meme", "emoji", "emojis", "wifi", "bluetooth", "okay", "gonna", "wanna", "kinda", "yeah", "yep", "nope", "gotta", "etc", "mr", "mrs", "ms", "dr", "prof", "inc", "llc", "ltd", "inbox", "outbox", "spam", "computer", "computers", "banana", "bananas", "difficult", "difficulty", "dictionary", "excellent", "library", "independent", "privilege", "vacuum", "vegetable", "vegetables", "rhythm", "maintenance", "pronunciation", "questionnaire", "neighbor", "neighbors", "parallel", "recommend", "recommended", "surprise", "surprised", "program", "programs", "programming", "programmed", "stopped", "running", "planned", "weekend", "homework", "airport", "birthday", "sunshine", "football", "basketball", "baseball", "restaurant", "restaurants", "stored", "stayed", "stated", "workspace", "workspaces", "reliably", "fullscreen", "spellcheck", "spellchecker"];

export const COMMON_TYPOS = {"goint":["going"],"goin":["going"],"markit":["market"],"mraket":["market"],"tomorow":["tomorrow"],"tommorow":["tomorrow"],"tommorrow":["tomorrow"],"tomrw":["tomorrow"],"yesterdy":["yesterday"],"todya":["today"],"teh":["the"],"hte":["the"],"adn":["and"],"nad":["and"],"taht":["that"],"thta":["that"],"waht":["what"],"wht":["what"],"yuor":["your"],"yuo":["you"],"jsut":["just"],"jstu":["just"],"becuase":["because"],"beacuse":["because"],"becasue":["because"],"becouse":["because"],"thier":["their","there"],"theyr":["their","they're"],"wich":["which"],"whitch":["which"],"definately":["definitely"],"definatly":["definitely"],"definetly":["definitely"],"definitly":["definitely"],"recieve":["receive"],"receve":["receive"],"recieved":["received"],"recieving":["receiving"],"acheive":["achieve"],"achive":["achieve"],"beleive":["believe"],"belive":["believe"],"freind":["friend"],"feind":["friend","find"],"seperate":["separate"],"seperated":["separated"],"seperately":["separately"],"occured":["occurred"],"occuring":["occurring"],"occurence":["occurrence"],"untill":["until"],"wierd":["weird"],"writting":["writing"],"writen":["written"],"wroted":["wrote"],"grammer":["grammar"],"speling":["spelling"],"accomodate":["accommodate"],"acommodate":["accommodate"],"neccessary":["necessary"],"necesary":["necessary"],"nessessary":["necessary"],"independant":["independent"],"persistant":["persistent"],"priviledge":["privilege"],"publically":["publicly"],"refered":["referred"],"prefered":["preferred"],"relevent":["relevant"],"revelant":["relevant"],"rythm":["rhythm"],"succesful":["successful"],"successfull":["successful"],"truely":["truly"],"buisness":["business"],"busines":["business"],"calender":["calendar"],"cemetary":["cemetery"],"changable":["changeable"],"concious":["conscious"],"existance":["existence"],"foriegn":["foreign"],"goverment":["government"],"govement":["government"],"harrass":["harass"],"hygeine":["hygiene"],"ignorence":["ignorance"],"immedietly":["immediately"],"immediatly":["immediately"],"knowlege":["knowledge"],"knwo":["know"],"konw":["know"],"liason":["liaison"],"libary":["library"],"maintainance":["maintenance"],"millenium":["millennium"],"mispell":["misspell"],"noticable":["noticeable"],"occassion":["occasion"],"parliment":["parliament"],"peice":["piece"],"perseverence":["perseverance"],"posession":["possession"],"proffesor":["professor"],"pronounciation":["pronunciation"],"reccomend":["recommend"],"recomend":["recommend"],"rediculous":["ridiculous"],"religous":["religious"],"resistence":["resistance"],"sargent":["sergeant"],"seige":["siege"],"similiar":["similar"],"speach":["speech"],"strenght":["strength"],"stoped":["stopped"],"supercede":["supersede"],"suprise":["surprise"],"surprize":["surprise"],"tatoo":["tattoo"],"tendancy":["tendency"],"threshhold":["threshold"],"tounge":["tongue"],"twelth":["twelfth"],"vaccuum":["vacuum"],"vacum":["vacuum"],"vegatable":["vegetable"],"visious":["vicious"],"wellfare":["welfare"],"woudl":["would"],"shoudl":["should"],"coudl":["could"],"abuot":["about"],"abotu":["about"],"agian":["again"],"alwasy":["always"],"alwyas":["always"],"amke":["make"],"mkae":["make"],"beter":["better"],"bettr":["better"],"chagne":["change"],"chnage":["change"],"comittee":["committee"],"comming":["coming"],"completly":["completely"],"curently":["currently"],"currenly":["currently"],"diffrent":["different"],"diferent":["different"],"embarass":["embarrass"],"enviroment":["environment"],"equiped":["equipped"],"espically":["especially"],"exagerate":["exaggerate"],"excellant":["excellent"],"exmaple":["example"],"experiance":["experience"],"explaination":["explanation"],"familar":["familiar"],"febuary":["february"],"finaly":["finally"],"firts":["first"],"frist":["first"],"florescent":["fluorescent"],"forcast":["forecast"],"fourty":["forty"],"foward":["forward"],"frined":["friend"],"generaly":["generally"],"greif":["grief"],"guage":["gauge"],"gaurd":["guard"],"happend":["happened"],"hapened":["happened"],"heigth":["height"],"helpo":["help","hello"],"helo":["hello","help","hero"],"hwo":["how","who"],"importnat":["important"],"improtant":["important"],"intresting":["interesting"],"intersting":["interesting"],"langauge":["language"],"languge":["language"],"leight":["light"],"lenght":["length"],"liek":["like"],"litle":["little"],"managment":["management"],"measage":["message"],"mesage":["message"],"messaage":["message"],"minuts":["minutes"],"minit":["minute"],"morgage":["mortgage"],"neigbor":["neighbor"],"nieghbor":["neighbor"],"oppertunity":["opportunity"],"oportunity":["opportunity"],"orginal":["original"],"orignal":["original"],"ouput":["output"],"parrallel":["parallel"],"particulary":["particularly"],"pasword":["password"],"passwrod":["password"],"pepole":["people"],"poeple":["people"],"personaly":["personally"],"plese":["please"],"plase":["please","place"],"posible":["possible"],"possable":["possible"],"probly":["probably"],"probaly":["probably"],"progam":["program"],"programe":["program"],"promiss":["promise"],"quesiton":["question"],"queston":["question"],"quikly":["quickly"],"realy":["really"],"relly":["really"],"rememeber":["remember"],"rember":["remember"],"repsonse":["response"],"responsiblity":["responsibility"],"restarant":["restaurant"],"restaraunt":["restaurant"],"resturant":["restaurant"],"shedule":["schedule"],"scedule":["schedule"],"secratary":["secretary"],"sentance":["sentence"],"serach":["search"],"saerch":["search"],"shcool":["school"],"skool":["school"],"somthing":["something"],"somehting":["something"],"studing":["studying"],"stydying":["studying"],"sucess":["success"],"sugestion":["suggestion"],"suport":["support"],"tecnology":["technology"],"technolgy":["technology"],"thansk":["thanks"],"thnaks":["thanks"],"throught":["through","thought"],"togther":["together"],"togehter":["together"],"truley":["truly"],"understnad":["understand"],"undestand":["understand"],"usally":["usually"],"usualy":["usually"],"wrok":["work"],"yestrday":["yesterday"]};

let _wordSet = null;
let _fullLoaded = false;
let _loadPromise = null;
let _coreRankMap = null;
let _deleteIndex = null;

function ensureCoreRank() {
  if (_coreRankMap) return _coreRankMap;
  const map = new Map();
  CORE_WORDS_LIST.forEach((word, idx) => {
    if (!map.has(word)) map.set(word, idx);
  });
  for (const w of SHORT_WORDS) {
    if (!map.has(w)) map.set(w, CORE_WORDS_LIST.length + 10);
  }
  _coreRankMap = map;
  return map;
}

function ensureBaseSet() {
  if (_wordSet) return _wordSet;
  const set = new Set();
  for (const w of CORE_WORDS_LIST) set.add(w);
  for (const w of SHORT_WORDS) set.add(w);
  for (const w of CONTRACTIONS) set.add(w);
  _wordSet = set;
  return set;
}

function decodeStemsIntoSet(encoded, set) {
  const tokens = encoded.split(" ");
  let prev = "";
  for (let i = 0; i < tokens.length; i += 1) {
    const tok = tokens[i];
    if (!tok) continue;
    const prefixLen = tok.charCodeAt(0) - 48;
    const word = prev.slice(0, prefixLen) + tok.slice(1);
    set.add(word);
    prev = word;
  }
}

export function isFullDictionaryLoaded() {
  return _fullLoaded;
}

export async function loadFullDictionary(customEncodedText = null) {
  if (_fullLoaded) return true;
  if (_loadPromise) return _loadPromise;

  const set = ensureBaseSet();
  ensureCoreRank();

  _loadPromise = (async () => {
    try {
      let text = customEncodedText;
      if (!text && typeof fetch === "function") {
        const res = await fetch("/dict/en-stems.txt");
        if (res.ok) {
          text = await res.text();
        }
      }
      if (text) {
        decodeStemsIntoSet(text, set);
      }
      _fullLoaded = true;
      return true;
    } catch {
      _fullLoaded = true; // Fall back gracefully to core lexicon offline
      return false;
    }
  })();

  return _loadPromise;
}

function buildDeleteIndex() {
  if (_deleteIndex) return _deleteIndex;
  const idx = new Map();
  const addDel = (key, target) => {
    let arr = idx.get(key);
    if (!arr) {
      arr = [];
      idx.set(key, arr);
    }
    if (arr.length < 10 && !arr.includes(target)) {
      arr.push(target);
    }
  };

  for (const word of CORE_WORDS_LIST) {
    if (word.length < 3 || word.length > 16) continue;
    for (let i = 0; i < word.length; i += 1) {
      const d1 = word.slice(0, i) + word.slice(i + 1);
      addDel(d1, word);
    }
  }
  _deleteIndex = idx;
  return idx;
}

function hasStem(set, stem) {
  return Boolean(stem && set.has(stem));
}

export function isValidWord(rawWord, customDictionary = null) {
  if (!rawWord) return true;
  const cleaned = rawWord.replace(/[’]/g, "'").toLowerCase();
  if (!cleaned) return true;
  if (customDictionary && customDictionary.has(cleaned)) return true;

  let word = cleaned;
  if (word.endsWith("'s") && word.length > 2) {
    word = word.slice(0, -2);
  } else if (word.endsWith("s'") && word.length > 2) {
    word = word.slice(0, -1);
  }
  if (customDictionary && customDictionary.has(word)) return true;

  if (SHORT_WORDS.has(word) || CONTRACTIONS.has(word)) return true;
  if (COMMON_TYPOS[word]) return false;

  const set = ensureBaseSet();
  if (set.has(word)) return true;

  if (word.length >= 4) {
    const sBase = word.slice(0, -1);
    if (
      word.endsWith("s") &&
      !/([^aeiou]y|[sxz]|ch|sh)$/.test(sBase) &&
      hasStem(set, sBase)
    ) {
      return true;
    }
    if (word.endsWith("es") && hasStem(set, word.slice(0, -2))) return true;
    if (word.endsWith("ed")) {
      const base = word.slice(0, -2);
      if (hasStem(set, base) || hasStem(set, word.slice(0, -1))) return true;
      if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
        if (hasStem(set, base.slice(0, -1))) return true;
      }
    }
    if (word.endsWith("ing") && word.length >= 5) {
      const base = word.slice(0, -3);
      if (hasStem(set, base) || hasStem(set, `${base}e`)) return true;
      if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
        if (hasStem(set, base.slice(0, -1))) return true;
      }
    }
    if (word.endsWith("ly") && word.length >= 5) {
      const base = word.slice(0, -2);
      if (hasStem(set, base)) return true;
      if (base.endsWith("i") && hasStem(set, `${base.slice(0, -1)}y`)) return true;
      if (base.endsWith("al") && hasStem(set, base.slice(0, -2))) return true;
    }
    if (word.endsWith("er") && word.length >= 4) {
      const base = word.slice(0, -2);
      if (hasStem(set, base) || hasStem(set, word.slice(0, -1))) return true;
      if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
        if (hasStem(set, base.slice(0, -1))) return true;
      }
    }
    if (word.endsWith("est") && word.length >= 5) {
      const base = word.slice(0, -3);
      if (hasStem(set, base) || hasStem(set, `${base}e`)) return true;
      if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
        if (hasStem(set, base.slice(0, -1))) return true;
      }
    }
    if (word.endsWith("ies") && word.length >= 5 && hasStem(set, `${word.slice(0, -3)}y`)) return true;
    if (word.endsWith("ied") && word.length >= 5 && hasStem(set, `${word.slice(0, -3)}y`)) return true;
    if (word.endsWith("ness") && word.length >= 6) {
      const base = word.slice(0, -4);
      if (hasStem(set, base) || (base.endsWith("i") && hasStem(set, `${base.slice(0, -1)}y`))) return true;
    }
    if (word.endsWith("ment") && word.length >= 6 && hasStem(set, word.slice(0, -4))) return true;
    if (word.endsWith("ful") && word.length >= 5 && hasStem(set, word.slice(0, -3))) return true;
    if (word.endsWith("less") && word.length >= 6 && hasStem(set, word.slice(0, -4))) return true;
  }

  return false;
}

function damerauLevenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (Math.abs(m - n) > 2) return 3;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i += 1) dp[i][0] = i;
  for (let j = 0; j <= n; j += 1) dp[0][j] = j;

  for (let i = 1; i <= m; i += 1) {
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, dp[i - 2][j - 2] + 1);
      }
      dp[i][j] = val;
    }
  }
  return dp[m][n];
}

function matchCasing(source, target) {
  if (!source || !target) return target;
  if (source === source.toUpperCase() && source.length > 1) {
    return target.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase() && source.slice(1) === source.slice(1).toLowerCase()) {
    return target[0].toUpperCase() + target.slice(1);
  }
  return target;
}

export function getSpellingSuggestions(rawWord, limit = 4) {
  if (!rawWord) return [];
  const lower = rawWord.replace(/[’]/g, "'").toLowerCase();

  const candidates = new Map();
  const rankMap = ensureCoreRank();
  const delIdx = buildDeleteIndex();
  const set = ensureBaseSet();

  const addCandidate = (word, distance) => {
    if (!word || word === lower) return;
    const rank = rankMap.get(word);
    const baseScore = rank !== undefined ? rank : (set.has(word) ? 12000 : 18000);
    const prefixBonus = word[0] === lower[0] ? -50 : 0;
    const endingBonus =
      word.length >= 3 && lower.length >= 3 && word.slice(-2) === lower.slice(-2) ? -30 : 0;
    const lenPenalty = Math.abs(word.length - lower.length) * 20;
    const score = distance * 450 + baseScore + prefixBonus + endingBonus + lenPenalty;
    const prev = candidates.get(word);
    if (prev === undefined || score < prev) {
      candidates.set(word, score);
    }
  };

  if (COMMON_TYPOS[lower]) {
    COMMON_TYPOS[lower].forEach((word, i) => {
      candidates.set(word, -1000 + i * 10);
    });
  }

  const keys = [lower];
  for (let i = 0; i < lower.length; i += 1) {
    keys.push(lower.slice(0, i) + lower.slice(i + 1));
  }

  for (const k of keys) {
    const matches = delIdx.get(k);
    if (matches) {
      for (const m of matches) {
        const dist = damerauLevenshtein(lower, m);
        if (dist <= 2) addCandidate(m, dist);
      }
    }
  }

  // Fast edit-1 mutations against core vocabulary first, then full dictionary fallback
  if (lower.length <= 14) {
    const alpha = "abcdefghijklmnopqrstuvwxyz";
    const generalMatches = [];
    const tryEdit1 = (cand) => {
      if (cand === lower) return;
      if (rankMap.has(cand)) {
        addCandidate(cand, 1);
      } else if (set.has(cand)) {
        generalMatches.push(cand);
      }
    };
    for (let i = 0; i < lower.length; i += 1) {
      tryEdit1(lower.slice(0, i) + lower.slice(i + 1));
      if (i < lower.length - 1) {
        tryEdit1(lower.slice(0, i) + lower[i + 1] + lower[i] + lower.slice(i + 2));
      }
      for (let c = 0; c < alpha.length; c += 1) {
        tryEdit1(lower.slice(0, i) + alpha[c] + lower.slice(i + 1));
      }
    }
    for (let i = 0; i <= lower.length; i += 1) {
      for (let c = 0; c < alpha.length; c += 1) {
        tryEdit1(lower.slice(0, i) + alpha[c] + lower.slice(i));
      }
    }
    // Only pull general stems when core dictionary yielded no matches
    if (candidates.size === 0) {
      for (const gm of generalMatches) {
        addCandidate(gm, 1);
      }
    }
  }

  // Phonetic & double-letter patterns for common multi-char typos (edit-2 safe)
  if (candidates.size < limit && lower.length >= 4 && lower.length <= 16) {
    const patternSeeds = new Set();
    // Collapse triple/double letters
    for (let i = 0; i < lower.length - 1; i += 1) {
      if (lower[i] === lower[i + 1]) {
        patternSeeds.add(lower.slice(0, i) + lower.slice(i + 1));
      } else {
        patternSeeds.add(lower.slice(0, i + 1) + lower[i] + lower.slice(i + 1));
      }
    }
    const swaps = [
      ["ei", "ie"], ["ie", "ei"], ["ph", "f"], ["f", "ph"],
      ["ea", "ee"], ["ee", "ea"], ["tion", "sion"], ["sion", "tion"],
      ["ance", "ence"], ["ence", "ance"], ["able", "ible"], ["ible", "able"],
      ["ant", "ent"], ["ent", "ant"], ["ck", "k"], ["k", "c"], ["c", "k"],
      ["c", "s"], ["s", "c"], ["au", "ou"], ["ou", "au"],
    ];
    for (const [from, to] of swaps) {
      let idx = lower.indexOf(from);
      while (idx !== -1) {
        patternSeeds.add(lower.slice(0, idx) + to + lower.slice(idx + from.length));
        idx = lower.indexOf(from, idx + 1);
      }
    }

    for (const seed of patternSeeds) {
      if (seed !== lower && isValidWord(seed)) {
        const dist = damerauLevenshtein(lower, seed);
        if (dist <= 2) addCandidate(seed, dist);
      }
      // Also check 1-delete/insert/sub on pattern seed against core/general stems
      for (let i = 0; i < seed.length; i += 1) {
        const d1 = seed.slice(0, i) + seed.slice(i + 1);
        if (d1 !== lower && (rankMap.has(d1) || set.has(d1))) {
          const dist = damerauLevenshtein(lower, d1);
          if (dist <= 2) addCandidate(d1, dist);
        }
      }
    }
  }

  if (candidates.size < limit) {
    for (const word of CORE_WORDS_LIST) {
      if (Math.abs(word.length - lower.length) > 2) continue;
      const dist = damerauLevenshtein(lower, word);
      if (dist <= 2) addCandidate(word, dist);
    }
  }

  return Array.from(candidates.entries())
    .sort((a, b) => a[1] - b[1])
    .slice(0, limit)
    .map(([w]) => matchCasing(rawWord, w));
}
