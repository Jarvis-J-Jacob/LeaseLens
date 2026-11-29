import type { Language } from "./lease";

/**
 * Fixed text of the risk card in Kannada and Hindi.
 * Machine translated. A native speaker has not checked it yet.
 */
export type CardText = {
  lawTitle: string;
  fairerTitle: string;
  courtsTitle: string;
  modelNote: string;
  noLaw: string;
  pastCases: string;
  seeCases: string;
  hideCases: string;
  source: string;
  caseSentence: (refunds: number, total: number, label: string) => string;
  outcome: { "tenant won": string; "landlord won": string; partly: string };
  category: Record<string, string>;
  counterEnglish: string;
};

const EN: CardText = {
  lawTitle: "What the law says",
  fairerTitle: "Fairer wording",
  courtsTitle: "What courts decided",
  modelNote: "This is a model law. It is not in force in Karnataka yet.",
  noLaw: "No rent law covers this clause. You can still ask for a change.",
  pastCases: "Past cases do not decide your case.",
  seeCases: "See the cases",
  hideCases: "Hide the cases",
  source: "Source",
  caseSentence: (refunds, total, label) =>
    `In ${refunds} of ${total} home rental cases about ${label}, the court ordered a refund.`,
  outcome: { "tenant won": "Tenant won", "landlord won": "Landlord won", partly: "Partly" },
  category: {},
  counterEnglish: "",
};

const KN: CardText = {
  lawTitle: "ಕಾನೂನು ಏನು ಹೇಳುತ್ತದೆ",
  fairerTitle: "ನ್ಯಾಯಯುತ ಪದಗಳು",
  courtsTitle: "ಕೋರ್ಟ್‌ಗಳು ಏನು ತೀರ್ಪು ನೀಡಿದವು",
  modelNote: "ಇದು ಮಾದರಿ ಕಾನೂನು. ಕರ್ನಾಟಕದಲ್ಲಿ ಇದು ಇನ್ನೂ ಜಾರಿಯಲ್ಲಿಲ್ಲ.",
  noLaw: "ಈ ಷರತ್ತಿಗೆ ಯಾವ ಬಾಡಿಗೆ ಕಾನೂನೂ ಅನ್ವಯಿಸುವುದಿಲ್ಲ. ಆದರೂ ನೀವು ಬದಲಾವಣೆ ಕೇಳಬಹುದು.",
  pastCases: "ಹಿಂದಿನ ಪ್ರಕರಣಗಳು ನಿಮ್ಮ ಪ್ರಕರಣವನ್ನು ನಿರ್ಧರಿಸುವುದಿಲ್ಲ.",
  seeCases: "ಪ್ರಕರಣಗಳನ್ನು ನೋಡಿ",
  hideCases: "ಪ್ರಕರಣಗಳನ್ನು ಮುಚ್ಚಿ",
  source: "ಮೂಲ",
  caseSentence: (refunds, total, label) =>
    `${label} ಬಗ್ಗೆ ${total} ಮನೆ ಬಾಡಿಗೆ ಪ್ರಕರಣಗಳಲ್ಲಿ ${refunds} ಪ್ರಕರಣಗಳಲ್ಲಿ ಕೋರ್ಟ್ ಹಣ ಹಿಂತಿರುಗಿಸುವಂತೆ ಆದೇಶಿಸಿದೆ.`,
  outcome: { "tenant won": "ಬಾಡಿಗೆದಾರ ಗೆದ್ದರು", "landlord won": "ಮಾಲೀಕ ಗೆದ್ದರು", partly: "ಭಾಗಶಃ" },
  category: {
    deposit: "ಠೇವಣಿ",
    "painting-charges": "ಬಣ್ಣ ಹಚ್ಚುವ ಶುಲ್ಕ",
    "cleaning-charges": "ಸ್ವಚ್ಛಗೊಳಿಸುವ ಶುಲ್ಕ",
    repairs: "ರಿಪೇರಿ",
    maintenance: "ನಿರ್ವಹಣಾ ಶುಲ್ಕ",
    "notice-period": "ನೋಟಿಸ್ ಅವಧಿ",
    "deductions-at-move-out": "ಮನೆ ಬಿಡುವಾಗ ಕಡಿತ",
    "landlord-entry": "ಮಾಲೀಕರ ಪ್ರವೇಶ",
    "lock-in": "ಲಾಕ್-ಇನ್ ಅವಧಿ",
    "rent-increase": "ಬಾಡಿಗೆ ಹೆಚ್ಚಳ",
    subletting: "ಸಬ್‌ಲೆಟ್",
    pets: "ಸಾಕುಪ್ರಾಣಿ",
    guests: "ಅತಿಥಿ",
    "broker-fees": "ಬ್ರೋಕರ್ ಶುಲ್ಕ",
    other: "ಬೇರೆ ವಿಷಯಗಳು",
  },
  counterEnglish: "ಒಪ್ಪಂದ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿದೆ, ಇಬ್ಬರೂ ಸಹಿ ಮಾಡಲು.",
};

const HI: CardText = {
  lawTitle: "कानून क्या कहता है",
  fairerTitle: "ज़्यादा निष्पक्ष शब्द",
  courtsTitle: "अदालतों ने क्या फैसला दिया",
  modelNote: "यह एक मॉडल कानून है। यह कर्नाटक में अभी लागू नहीं है।",
  noLaw: "इस शर्त पर कोई किराया कानून लागू नहीं होता। फिर भी आप बदलाव माँग सकते हैं।",
  pastCases: "पुराने मामले आपके मामले का फैसला नहीं करते।",
  seeCases: "मामले देखें",
  hideCases: "मामले छिपाएँ",
  source: "स्रोत",
  caseSentence: (refunds, total, label) =>
    `${label} के ${total} घर किराये के मामलों में ${refunds} में अदालत ने पैसा लौटाने का आदेश दिया।`,
  outcome: { "tenant won": "किरायेदार जीता", "landlord won": "मकान मालिक जीता", partly: "कुछ हद तक" },
  category: {
    deposit: "जमा रकम",
    "painting-charges": "पेंटिंग का खर्च",
    "cleaning-charges": "सफ़ाई का खर्च",
    repairs: "मरम्मत",
    maintenance: "रख-रखाव का खर्च",
    "notice-period": "नोटिस की अवधि",
    "deductions-at-move-out": "घर छोड़ते समय कटौती",
    "landlord-entry": "मकान मालिक का प्रवेश",
    "lock-in": "लॉक-इन अवधि",
    "rent-increase": "किराए में बढ़ोतरी",
    subletting: "सबलेट",
    pets: "पालतू जानवर",
    guests: "मेहमान",
    "broker-fees": "ब्रोकर फीस",
    other: "दूसरे विषय",
  },
  counterEnglish: "यह समझौता अंग्रेज़ी में है ताकि दोनों पक्ष हस्ताक्षर कर सकें।",
};

const ALL: Record<Language, CardText> = { en: EN, kn: KN, hi: HI };

export function cardText(language: Language): CardText {
  return ALL[language] ?? EN;
}

/** Category words in the selected language; English falls back to the English label. */
export function categoryWord(language: Language, category: string | undefined, english: string): string {
  const text = cardText(language);
  if (language === "en") return english;
  return text.category[category ?? ""] ?? english;
}
