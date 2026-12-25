import type { AppSettings, Language } from '../types';

// Translates default seeded text cleanly when the user switches language,
// while leaving custom user-typed names/notes completely untouched.
const DEFAULT_PHRASE_MAP: Record<string, { ne: string; hi: string; en: string }> = {
  // Default owner / shop / address
  'आमा': { ne: 'आमा', hi: 'माँ', en: 'Owner' },
  'आमाको पसल': { ne: 'आमाको पसल', hi: 'मेरी दुकान', en: 'My Shop' },
  'काठमाडौं': { ne: 'काठमाडौं', hi: 'काठमांडू', en: 'Kathmandu' },
  // Demo entries
  'कपासको सुट बिक्री': { ne: 'कपासको सुट बिक्री', hi: 'सूती सूट बिक्री', en: 'Cotton suit sale' },
  'कुर्ता र सुरुवाल': { ne: 'कुर्ता र सुरुवाल', hi: 'कुर्ता और सलवार', en: 'Kurta set sale' },
  'चिया र खाजा': { ne: 'चिया र खाजा', hi: 'चाय और नाश्ता', en: 'Tea & snacks' },
  '२ वटा ऊनी शल': { ne: '२ वटा ऊनी शल', hi: '२ ऊनी शॉल', en: '2 wool shawls' },
  'नयाँ कपडा थोक खरिद': { ne: 'नयाँ कपडा थोक खरिद', hi: 'नए कपड़े थोक खरीद', en: 'Wholesale cloth stock' },
  'साडी उधारीमा लग्नुभयो': { ne: 'साडी उधारीमा लग्नुभयो', hi: 'साड़ी उधार ली', en: 'Saree on credit' },
  'ब्लाउज र कुर्ता सिलाई': { ne: 'ब्लाउज र कुर्ता सिलाई', hi: 'ब्लाउज और कुर्ता सिलाई', en: 'Blouse & kurta tailoring' },
  'बिजुली बिल': { ne: 'बिजुली बिल', hi: 'बिजली बिल', en: 'Electricity bill' },
  'तरकारी र चामल': { ne: 'तरकारी र चामल', hi: 'सब्जी और चावल', en: 'Vegetables & rice' },
  'ढाका टोपी र कपडा': { ne: 'ढाका टोपी र कपडा', hi: 'ढाका टोपी और कपड़ा', en: 'Dhaka cap & cloth' },
  'थोक बजार गाडी भाडा': { ne: 'थोक बजार गाडी भाडा', hi: 'थोक बाजार किराया', en: 'Market transport fare' },
  'उधारी आंशिक फिर्ता': { ne: 'उधारी आंशिक फिर्ता', hi: 'उधार आंशिक वापसी', en: 'Partial credit repayment' },
  'झोला र प्याकिङ टेप': { ne: 'झोला र प्याकिङ टेप', hi: 'थैला और पैकिंग टेप', en: 'Bags & packing tape' },
  '३ वटा सुट बिक्री': { ne: '३ वटा सुट बिक्री', hi: '३ सूट बिक्री', en: '3 suits sold' },
  'कपडा उधारी': { ne: 'कपडा उधारी', hi: 'कपड़े की उधारी', en: 'Cloth on credit' },
  'पसलको मासिक भाडा': { ne: 'पसलको मासिक भाडा', hi: 'दुकान का मासिक किराया', en: 'Monthly shop rent' },
  'थोक व्यापारीबाट उधारी': { ne: 'थोक व्यापारीबाट उधारी', hi: 'थोक व्यापारी से उधार', en: 'Wholesale credit' },
  'घरको ग्यास र पानी': { ne: 'घरको ग्यास र पानी', hi: 'घर की गैस और पानी', en: 'Home gas & water' },
  'साडी बिक्री': { ne: 'साडी बिक्री', hi: 'साड़ी बिक्री', en: 'Saree sale' },
  'मंसिर कपडा बिक्री': { ne: 'मंसिर कपडा बिक्री', hi: 'पिछले माह कपड़े बिक्री', en: 'Monthly cloth sales' },
  'पसल भाडा': { ne: 'पसल भाडा', hi: 'दुकान किराया', en: 'Shop rent' },
  'थोक सामान खरिद': { ne: 'थोक सामान खरिद', hi: 'थोक सामान खरीद', en: 'Wholesale stock purchase' },
  'सिलाई र सुट': { ne: 'सिलाई र सुट', hi: 'सिलाई और सूट', en: 'Tailoring & suits' },
  'खाजा खर्च': { ne: 'खाजा खर्च', hi: 'नाश्ता खर्च', en: 'Snacks expense' },
  'सल र स्विटर': { ne: 'सल र स्विटर', hi: 'शॉल और स्वेटर', en: 'Shawl & sweater' },
  'घरको रासन': { ne: 'घरको रासन', hi: 'घर का राशन', en: 'Home groceries' },
  'तिहार विशेष बिक्री': { ne: 'तिहार विशेष बिक्री', hi: 'त्योहार विशेष बिक्री', en: 'Festival special sales' },
  'तिहारको सामान': { ne: 'तिहारको सामान', hi: 'त्योहार का सामान', en: 'Festival stock' },
  'चाडपर्व खर्च': { ne: 'चाडपर्व खर्च', hi: 'त्योहार खर्च', en: 'Festival expense' },
  'दशैंको नयाँ कपडा': { ne: 'दशैंको नयाँ कपडा', hi: 'दशहरा के नए कपड़े', en: 'Dashain cloth sales' },
  'दशैं स्टक खरिद': { ne: 'दशैं स्टक खरिद', hi: 'दशहरा स्टॉक खरीद', en: 'Dashain stock purchase' },
  'भदौको बिक्री': { ne: 'भदौको बिक्री', hi: 'मासिक बिक्री', en: 'Bhadra sales' },
  'सामान खरिद': { ne: 'सामान खरिद', hi: 'सामान खरीद', en: 'Stock purchase' },
  'साउनको बिक्री': { ne: 'साउनको बिक्री', hi: 'सावन बिक्री', en: 'Shrawan sales' },
  'चुरा र हरिया कपडा': { ne: 'चुरा र हरिया कपडा', hi: 'चूड़ियां और हरे कपड़े', en: 'Bangles & green cloth' },
  // Demo people
  'सीता दिदी': { ne: 'सीता दिदी', hi: 'सीता दीदी', en: 'Sita Sharma' },
  'कमला भाउजू': { ne: 'कमला भाउजू', hi: 'कमला भाभी', en: 'Kamala Thapa' },
  'रमेश होलसेल': { ne: 'रमेश होलसेल', hi: 'रमेश होलसेल', en: 'Ramesh Wholesale' },
  'हरी दाइ': { ne: 'हरी दाइ', hi: 'हरी भाई', en: 'Hari Rai' },
  // Goals & recurring
  'सिलाई मेसिन किन्न': { ne: 'सिलाई मेसिन किन्न', hi: 'सिलाई मशीन खरीद', en: 'New sewing machine' },
  'चाडपर्वको नयाँ स्टक': { ne: 'चाडपर्वको नयाँ स्टक', hi: 'त्योहार का नया स्टॉक', en: 'Festival stock reserve' },
  'पसलको भाडा': { ne: 'पसलको भाडा', hi: 'दुकान का किराया', en: 'Shop rent' },
  'बिजुली र पानी': { ne: 'बिजुली र पानी', hi: 'बिजली और पानी', en: 'Electricity & water' },
  // Quick templates
  'सुट बिक्री': { ne: 'सुट बिक्री', hi: 'सूट बिक्री', en: 'Suit sale' },
  'कुर्ता बिक्री': { ne: 'कुर्ता बिक्री', hi: 'कुर्ता बिक्री', en: 'Kurta sale' },
  'चिया खर्च': { ne: 'चिया खर्च', hi: 'चाय खर्च', en: 'Tea & snacks' },
  'थोक सामान': { ne: 'थोक सामान', hi: 'थोक सामान', en: 'Wholesale stock' },
};

export function localizeText(text: string | undefined, lang: Language): string {
  if (!text) return '';
  const hit = DEFAULT_PHRASE_MAP[text.trim()];
  return hit ? hit[lang] : text;
}

export function getDisplayGreeting(settings: AppSettings): { title: string; subtitle: string } {
  const lang = settings.language;
  const owner = localizeText(settings.ownerName, lang);
  if (lang === 'en') {
    return {
      title: `Hi ${owner || 'there'}!`,
      subtitle: 'Welcome to your shop',
    };
  }
  if (lang === 'hi') {
    return {
      title: `नमस्ते ${owner || ''}!`.trim(),
      subtitle: 'आपकी दुकान में स्वागत है',
    };
  }
  return {
    title: `नमस्ते ${owner || ''}!`.trim(),
    subtitle: 'तपाईंको खातामा स्वागत छ',
  };
}

export function getDisplayShopName(settings: AppSettings): string {
  return localizeText(settings.shopName, settings.language) || settings.shopName;
}
