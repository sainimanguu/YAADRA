const copy = {
  English: {
    games: {
      basket: ['Basket Game', 'Working Memory & Recall'], sequence: ['What Comes Next?', 'Pattern & Sequencing'], missing: ["What’s Missing?", 'Visual Short-Term Memory'], recognition: ['What Is This?', 'Object Recognition'], difference: ['What Changed?', 'Attention & Visual Change']
    },
    unavailable: ['Abandoned sessions are not recorded by the current game flow.', 'Hint usage and per-question mistake patterns are not stored.', 'A separate completion-time field is not stored; recorded responseTime is used.'],
    summary: ({ totalSessions, totalGamesPlayed, averageAccuracy }) => `There are ${totalSessions} recorded game sessions across ${totalGamesPlayed} games in this period. Average recorded accuracy is ${averageAccuracy}%. These figures describe game activity only and are not a diagnosis.`,
    emptySummary: 'There are not enough recorded game sessions in this period for a game performance analysis. Routine activity counts are shown separately when available.',
    gameFact: ({ game, sessions, accuracy, responseTime }) => `${game}: ${sessions} recorded sessions; average accuracy ${accuracy}%; average recorded response time ${responseTime} seconds.`,
    incorrectFact: ({ game, incorrect, sessions }) => `${game}: ${incorrect} incorrect answers recorded across ${sessions} sessions.`,
    timeFact: ({ game, first, last }) => `${game}: recorded response time changed from ${first} seconds in the earliest session to ${last} seconds in the latest session.`,
    notRecentFact: ({ game, suffix }) => `${game} has no recorded session in this period${suffix}.`,
    pendingFact: ({ pending, total }) => `${pending} of ${total} currently assigned routine activities are pending as of report generation.`,
    noSessionsFact: 'No game sessions are recorded in this reporting period.',
    observation: 'This is the recorded activity summary for this game in the selected period.',
    recommendOffer: ({ game }) => `Offer ${game} as an optional activity at its current caregiver-selected level.`,
    recommendPractice: ({ game }) => `Offer a short ${game} practice session. Keep the current difficulty unless a caregiver changes it.`,
    routineAction: ({ title }) => `The caregiver may keep “${title}” on the current routine or discuss a convenient time for it.`,
    noDataReason: 'No game sessions were recorded for this period, so only factual activity counts and insufficient-data guidance are shown.',
    noKeyReason: 'The selected AI provider key is not configured on the server; factual template summaries are shown.',
    providerUnavailable: 'The AI provider was unavailable; factual template summaries are shown.',
    credits: 'The AI provider quota or credits are exhausted; factual template summaries are shown meanwhile.',
    unauthorized: 'The AI provider rejected the server credential. Check that it is active and configured for API access.',
    forbidden: 'The AI provider denied this request. Check the server credential permissions and API access.',
    modelMissing: 'The configured AI model or endpoint was not found. Check the server model setting.',
    httpFailure: ({ status }) => `The AI provider request failed with HTTP ${status}. Factual template summaries are shown meanwhile.`
  },
  Hindi: {
    games: {
      basket: ['टोकरी का खेल', 'कार्यशील स्मृति और याद करना'], sequence: ['आगे क्या आएगा?', 'पैटर्न और क्रम'], missing: ['क्या गायब है?', 'दृश्य अल्पकालिक स्मृति'], recognition: ['यह क्या है?', 'वस्तु पहचान'], difference: ['क्या बदला?', 'ध्यान और दृश्य बदलाव']
    },
    unavailable: ['मौजूदा खेल में छोड़े गए सत्र दर्ज नहीं होते।', 'संकेतों का उपयोग और हर प्रश्न की गलती का विवरण सहेजा नहीं जाता।', 'अलग से पूरा होने का समय दर्ज नहीं होता; सहेजा गया प्रतिक्रिया समय दिखाया जाता है।'],
    summary: ({ totalSessions, totalGamesPlayed, averageAccuracy }) => `इस अवधि में ${totalGamesPlayed} खेलों के ${totalSessions} सत्र दर्ज हुए। औसत दर्ज सटीकता ${averageAccuracy}% है। ये आँकड़े केवल खेल गतिविधि बताते हैं, निदान नहीं।`,
    emptySummary: 'इस अवधि में खेल विश्लेषण के लिए पर्याप्त सत्र दर्ज नहीं हैं। उपलब्ध होने पर दिनचर्या की गतिविधियों की संख्या अलग दिखाई जाती है।',
    gameFact: ({ game, sessions, accuracy, responseTime }) => `${game} में ${sessions} सत्र दर्ज हुए; औसत सटीकता ${accuracy}% और औसत दर्ज प्रतिक्रिया समय ${responseTime} सेकंड था।`,
    incorrectFact: ({ game, incorrect, sessions }) => `${sessions} सत्रों में ${game} के ${incorrect} गलत उत्तर दर्ज हुए।`,
    timeFact: ({ game, first, last }) => `${game} में सबसे पहले दर्ज सत्र का प्रतिक्रिया समय ${first} सेकंड और नवीनतम सत्र का ${last} सेकंड था।`,
    notRecentFact: ({ game, suffix }) => `${game} का इस अवधि में कोई सत्र दर्ज नहीं है${suffix}।`,
    pendingFact: ({ pending, total }) => `रिपोर्ट बनाते समय निर्धारित ${total} गतिविधियों में से ${pending} बाकी थीं।`,
    noSessionsFact: 'इस रिपोर्ट अवधि में कोई खेल सत्र दर्ज नहीं है।',
    observation: 'यह चुनी गई अवधि में इस खेल की दर्ज गतिविधि का सारांश है।',
    recommendOffer: ({ game }) => `देखभालकर्ता द्वारा चुने गए मौजूदा स्तर पर ${game} को वैकल्पिक गतिविधि के रूप में दें।`,
    recommendPractice: ({ game }) => `${game} का छोटा अभ्यास सत्र दें। देखभालकर्ता के बदलाव तक मौजूदा कठिनाई रखें।`,
    routineAction: ({ title }) => `देखभालकर्ता “${title}” को मौजूदा दिनचर्या में रख सकते हैं या सुविधाजनक समय पर चर्चा कर सकते हैं।`,
    noDataReason: 'इस अवधि में खेल सत्र दर्ज नहीं हुए, इसलिए केवल गतिविधि की दर्ज संख्या और अपर्याप्त डेटा का संदेश दिखाया जा रहा है।',
    noKeyReason: 'चुने गए AI provider की server key सेट नहीं है; दर्ज डेटा पर आधारित सारांश दिखाए जा रहे हैं।',
    providerUnavailable: 'AI सेवा उपलब्ध नहीं थी; दर्ज डेटा पर आधारित सारांश दिखाए जा रहे हैं।',
    credits: 'AI provider की सीमा या क्रेडिट समाप्त हैं; अभी दर्ज डेटा पर आधारित सारांश दिखाए जा रहे हैं।',
    unauthorized: 'AI provider ने सर्वर क्रेडेंशियल स्वीकार नहीं किया। जाँचें कि यह सक्रिय है और API पहुँच उपलब्ध है।',
    forbidden: 'AI provider ने अनुरोध अस्वीकार किया। सर्वर क्रेडेंशियल की अनुमति और API पहुँच जाँचें।',
    modelMissing: 'निर्धारित AI मॉडल या endpoint नहीं मिला। सर्वर की मॉडल सेटिंग जाँचें।',
    httpFailure: ({ status }) => `AI provider अनुरोध में HTTP ${status} त्रुटि आई। अभी दर्ज डेटा पर आधारित सारांश दिखाए जा रहे हैं।`
  },
  Assamese: {
    games: {
      basket: ['বাস্কেট খেল', 'কাৰ্যকৰী স্মৃতি আৰু মনত পেলোৱা'], sequence: ['পৰৱৰ্তী কি আহিব?', 'নক্সা আৰু ক্ৰম'], missing: ['কি নাই?', 'দৃশ্যৰ হ্ৰস্বম্যাদী স্মৃতি'], recognition: ['এইটো কি?', 'বস্তু চিনাক্তকৰণ'], difference: ['কি সলনি হ’ল?', 'মনোযোগ আৰু দৃশ্যমান পৰিৱৰ্তন']
    },
    unavailable: ['বৰ্তমান খেলৰ ব্যৱস্থাত এৰি দিয়া অধিৱেশন লিপিবদ্ধ নহয়।', 'ইংগিত ব্যৱহাৰ আৰু প্ৰতিটো প্ৰশ্নৰ ভুলৰ ধৰণ সংৰক্ষণ কৰা নহয়।', 'সম্পূৰ্ণ হোৱাৰ পৃথক সময় লিপিবদ্ধ নহয়; সংৰক্ষিত উত্তৰৰ সময় ব্যৱহাৰ কৰা হয়।'],
    summary: ({ totalSessions, totalGamesPlayed, averageAccuracy }) => `এই সময়ছোৱাত ${totalGamesPlayed}টা খেলৰ ${totalSessions}টা অধিৱেশন লিপিবদ্ধ হৈছে। গড় লিপিবদ্ধ শুদ্ধতা ${averageAccuracy}%। এই সংখ্যাবোৰ কেৱল খেলৰ কাৰ্যকলাপৰ তথ্য, ৰোগ নিৰ্ণয় নহয়।`,
    emptySummary: 'এই সময়ছোৱাত খেলৰ বিশ্লেষণৰ বাবে পৰ্যাপ্ত অধিৱেশন লিপিবদ্ধ হোৱা নাই। উপলব্ধ হ’লে ৰুটিনৰ কাৰ্যকলাপৰ সংখ্যা পৃথকে দেখুওৱা হয়।',
    gameFact: ({ game, sessions, accuracy, responseTime }) => `${game}: ${sessions}টা অধিৱেশন লিপিবদ্ধ; গড় শুদ্ধতা ${accuracy}% আৰু গড় লিপিবদ্ধ উত্তৰৰ সময় ${responseTime} ছেকেণ্ড।`,
    incorrectFact: ({ game, incorrect, sessions }) => `${sessions}টা অধিৱেশনত ${game}ৰ ${incorrect}টা ভুল উত্তৰ লিপিবদ্ধ হৈছে।`,
    timeFact: ({ game, first, last }) => `${game}: প্ৰথম অধিৱেশনৰ উত্তৰৰ সময় ${first} ছেকেণ্ড আৰু শেহতীয়া অধিৱেশনৰ সময় ${last} ছেকেণ্ড আছিল।`,
    notRecentFact: ({ game, suffix }) => `${game}ৰ এই সময়ছোৱাত কোনো অধিৱেশন লিপিবদ্ধ হোৱা নাই${suffix}।`,
    pendingFact: ({ pending, total }) => `প্ৰতিবেদন সৃষ্টিৰ সময়ত নিৰ্ধাৰিত ${total}টা কাৰ্যকলাপৰ ${pending}টা বাকী আছিল।`,
    noSessionsFact: 'এই প্ৰতিবেদনৰ সময়ছোৱাত কোনো খেলৰ অধিৱেশন লিপিবদ্ধ হোৱা নাই।',
    observation: 'নিৰ্বাচিত সময়ছোৱাত এই খেলৰ লিপিবদ্ধ কাৰ্যকলাপৰ সাৰাংশ এয়া।',
    recommendOffer: ({ game }) => `যত্নকাৰীয়ে নিৰ্বাচন কৰা বৰ্তমানৰ স্তৰত ${game}ক বৈকল্পিক কাৰ্যকলাপ হিচাপে আগবঢ়াওক।`,
    recommendPractice: ({ game }) => `${game}ৰ এটা চুটি অনুশীলন অধিৱেশন আগবঢ়াওক। যত্নকাৰীয়ে সলনি নকৰালৈকে বৰ্তমানৰ কঠিনতা ৰাখক।`,
    routineAction: ({ title }) => `যত্নকাৰীয়ে “${title}” বৰ্তমানৰ ৰুটিনত ৰাখিব পাৰে বা সুবিধাজনক সময়ৰ বিষয়ে আলোচনা কৰিব পাৰে।`,
    noDataReason: 'এই সময়ছোৱাত খেলৰ অধিৱেশন লিপিবদ্ধ হোৱা নাই; সেয়ে কেৱল কাৰ্যকলাপৰ তথ্য আৰু পৰ্যাপ্ত তথ্য নথকাৰ বাৰ্তা দেখুওৱা হৈছে।',
    noKeyReason: 'নিৰ্বাচিত AI providerৰ server key সংৰূপিত কৰা হোৱা নাই; তথ্যভিত্তিক সাৰাংশ দেখুওৱা হৈছে।',
    providerUnavailable: 'AI সেৱা উপলব্ধ নাছিল; তথ্যভিত্তিক সাৰাংশ দেখুওৱা হৈছে।',
    credits: 'AI providerৰ সীমা বা ক্ৰেডিট শেষ হৈছে; এতিয়া তথ্যভিত্তিক সাৰাংশ দেখুওৱা হৈছে।',
    unauthorized: 'AI provider-এ ছাৰ্ভাৰৰ credential গ্ৰহণ কৰা নাই। ই সক্ৰিয় আৰু API সুবিধাসহ আছে নে পৰীক্ষা কৰক।',
    forbidden: 'AI provider-এ অনুৰোধটো নাকচ কৰিছে। ছাৰ্ভাৰৰ credentialৰ অনুমতি আৰু API সুবিধা পৰীক্ষা কৰক।',
    modelMissing: 'নিৰ্ধাৰিত AI model বা endpoint পোৱা নগ’ল। ছাৰ্ভাৰৰ model setting পৰীক্ষা কৰক।',
    httpFailure: ({ status }) => `AI provider অনুৰোধত HTTP ${status} ত্ৰুটি হৈছে। এতিয়া তথ্যভিত্তিক সাৰাংশ দেখুওৱা হৈছে।`
  }
};

export const supportedInsightLanguages = Object.keys(copy);

export function getInsightCopy(language = 'English') {
  return copy[language] || copy.English;
}

export function getLocalizedGame(game, language = 'English') {
  const copy = getInsightCopy(language);
  const [gameName, cognitiveDomain] = copy.games[game.gameId] || [game.gameName, game.cognitiveDomain];
  return { ...game, gameName, cognitiveDomain };
}
