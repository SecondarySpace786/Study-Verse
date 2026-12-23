import type { Difficulty } from "@/types";

/** Original practice questions, written for StudyVerse. They are not copied from any textbook. */
export interface PracticeSeed {
  subjectId: string;
  chapter: number;
  text: string;
  options: [string, string, string, string];
  correct: number;
  explanation: string;
  difficulty?: Difficulty;
}

export const PRACTICE: PracticeSeed[] = [
  { subjectId: "civ", chapter: 0, text: "لفظ Civics کا تعلق کس زبان کے الفاظ سے ہے؟", options: ["عربی", "لاطینی", "فارسی", "ترکی"], correct: 1, explanation: "Civics لاطینی الفاظ civis (شہری) اور civitas (شہر) سے نکلا ہے۔" },
  { subjectId: "civ", chapter: 1, text: "معاشرے کی بنیادی اکائی کسے کہا جاتا ہے؟", options: ["ریاست", "خاندان", "کمیونٹی", "قوم"], correct: 1, explanation: "خاندان معاشرے کا پہلا اور بنیادی ادارہ ہے۔", difficulty: "easy" },
  { subjectId: "civ", chapter: 2, text: "ریاست کے لازمی عناصر کی تعداد کتنی ہے؟", options: ["دو", "تین", "چار", "پانچ"], correct: 2, explanation: "آبادی، علاقہ، حکومت اور اقتدار اعلیٰ ریاست کے چار لازمی عناصر ہیں۔", difficulty: "easy" },
  { subjectId: "civ", chapter: 3, text: "اقتدار اعلیٰ کا وحدانی نظریہ کس مفکر سے منسوب ہے؟", options: ["جان آسٹن", "ارسطو", "افلاطون", "کارل مارکس"], correct: 0, explanation: "جان آسٹن نے اقتدار اعلیٰ کا قانونی یا وحدانی نظریہ پیش کیا۔", difficulty: "hard" },
  { subjectId: "civ", chapter: 4, text: "قانون بنانا حکومت کے کس شعبے کا کام ہے؟", options: ["عاملہ", "عدلیہ", "مقننہ", "بلدیہ"], correct: 2, explanation: "مقننہ قانون بناتی ہے، عاملہ نافذ کرتی ہے اور عدلیہ تشریح کرتی ہے۔", difficulty: "easy" },
  { subjectId: "civ", chapter: 4, text: "پاکستان کی قومی مقننہ کا نام کیا ہے؟", options: ["کانگریس", "مجلس شوریٰ", "لوک سبھا", "ڈوما"], correct: 1, explanation: "آئین پاکستان کے مطابق پارلیمنٹ کا نام مجلس شوریٰ ہے۔" },
  { subjectId: "civ", chapter: 7, text: "پاکستان کا موجودہ آئین کس سال نافذ ہوا؟", options: ["1956ء", "1962ء", "1973ء", "1985ء"], correct: 2, explanation: "موجودہ آئین 14 اگست 1973ء کو نافذ ہوا۔", difficulty: "easy" },
  { subjectId: "civ", chapter: 7, text: "برطانیہ کا آئین کس قسم کی معروف مثال ہے؟", options: ["غیر تحریری آئین", "مکمل تحریری آئین", "وفاقی آئین", "عارضی آئین"], correct: 0, explanation: "برطانوی آئین کسی ایک دستاویز میں درج نہیں، اس لیے اسے غیر تحریری کہا جاتا ہے۔" },

  { subjectId: "ilm", chapter: 0, text: "گھر اور روزمرہ ماحول سے بلا ارادہ حاصل ہونے والی تعلیم کیا کہلاتی ہے؟", options: ["رسمی تعلیم", "غیر رسمی تعلیم", "پیشہ ورانہ تعلیم", "فاصلاتی تعلیم"], correct: 1, explanation: "یہ تعلیم کسی مقررہ نصاب یا ادارے کے بغیر حاصل ہوتی ہے۔", difficulty: "easy" },
  { subjectId: "ilm", chapter: 2, text: "تعلیم کی نفسیاتی بنیاد کا سب سے زیادہ تعلق کس سے ہے؟", options: ["ملکی معیشت", "طالب علم کی صلاحیتیں اور دلچسپیاں", "جغرافیہ", "عمارت"], correct: 1, explanation: "نفسیاتی بنیاد متعلم کی ضروریات، صلاحیتوں اور انفرادی اختلافات پر زور دیتی ہے۔" },
  { subjectId: "ilm", chapter: 3, text: "والدین سے جینز کے ذریعے خصوصیات کی منتقلی کیا کہلاتی ہے؟", options: ["ماحول", "توارث", "تعلم", "پختگی"], correct: 1, explanation: "توارث (Heredity) موروثی خصوصیات کی منتقلی کا نام ہے۔", difficulty: "easy" },
  { subjectId: "ilm", chapter: 4, text: "سعی و خطا کے ذریعے تعلم کا نظریہ کس نے پیش کیا؟", options: ["تھارن ڈائیک", "پاولوف", "کوہلر", "سکنر"], correct: 0, explanation: "ایڈورڈ تھارن ڈائیک نے بلی پر تجربات سے سعی و خطا کا نظریہ پیش کیا۔" },
  { subjectId: "ilm", chapter: 4, text: "کلاسیکی تشریط کے تجربات میں پاولوف نے کس جانور پر تحقیق کی؟", options: ["چوہا", "کبوتر", "کتا", "بندر"], correct: 2, explanation: "پاولوف نے کتے میں گھنٹی اور خوراک کے تعلق سے مشروط ردعمل دکھایا۔", difficulty: "easy" },
  { subjectId: "ilm", chapter: 6, text: "غیر ہدایتی مشاورت کس ماہر نفسیات سے منسوب ہے؟", options: ["کارل راجرز", "ولیم سن", "بلوم", "فرائیڈ"], correct: 0, explanation: "کارل راجرز نے مسترشد مرکز یا غیر ہدایتی مشاورت کو فروغ دیا۔", difficulty: "hard" },

  { subjectId: "tar", chapter: 0, text: "سورۃ البقرۃ کی آیات کی تعداد کتنی ہے؟", options: ["200", "286", "129", "176"], correct: 1, explanation: "سورۃ البقرۃ 286 آیات کے ساتھ قرآن مجید کی سب سے طویل سورت ہے۔", difficulty: "easy" },
  { subjectId: "tar", chapter: 0, text: "آیت الکرسی کس سورت میں ہے؟", options: ["سورۃ البقرۃ", "سورۃ آل عمران", "سورۃ الانفال", "سورۃ التوبۃ"], correct: 0, explanation: "آیت الکرسی سورۃ البقرۃ کی آیت نمبر 255 ہے۔", difficulty: "easy" },
  { subjectId: "tar", chapter: 1, text: "سورۃ آل عمران کی آیات کی تعداد کتنی ہے؟", options: ["75", "129", "200", "286"], correct: 2, explanation: "سورۃ آل عمران کی 200 آیات ہیں۔" },
  { subjectId: "tar", chapter: 1, text: "سورۃ آل عمران میں کس غزوے کا تفصیلی تذکرہ ہے؟", options: ["غزوہ احد", "غزوہ خندق", "غزوہ خیبر", "غزوہ موتہ"], correct: 0, explanation: "سورۃ آل عمران کے ایک بڑے حصے میں غزوہ احد کے حالات بیان ہوئے ہیں۔" },
  { subjectId: "tar", chapter: 2, text: "سورۃ الانفال کا مرکزی پس منظر کون سا غزوہ ہے؟", options: ["غزوہ احد", "غزوہ بدر", "غزوہ تبوک", "غزوہ حنین"], correct: 1, explanation: "سورۃ الانفال غزوہ بدر کے بعد نازل ہوئی اور اس میں مال غنیمت کے احکام ہیں۔", difficulty: "easy" },
  { subjectId: "tar", chapter: 2, text: "سورۃ الانفال کی آیات کی تعداد کتنی ہے؟", options: ["75", "99", "110", "120"], correct: 0, explanation: "سورۃ الانفال کی 75 آیات ہیں۔" },
  { subjectId: "tar", chapter: 3, text: "کس سورت کے شروع میں بسم اللہ نہیں لکھی جاتی؟", options: ["سورۃ البقرۃ", "سورۃ الانفال", "سورۃ التوبۃ", "سورۃ آل عمران"], correct: 2, explanation: "سورۃ التوبۃ قرآن مجید کی واحد سورت ہے جس کے آغاز میں بسم اللہ نہیں۔", difficulty: "easy" },

  { subjectId: "eng", chapter: 1, text: "Choose the correct sentence.", options: ["Neither of the boys are here.", "Neither of the boys is here.", "Neither of the boys were here.", "Neither of the boy is here."], correct: 1, explanation: "‘Neither’ is singular, so it takes ‘is’." },
  { subjectId: "eng", chapter: 1, text: "Choose the synonym of ‘diligent’.", options: ["Careless", "Hard-working", "Silent", "Proud"], correct: 1, explanation: "A diligent person works carefully and steadily.", difficulty: "easy" },
  { subjectId: "eng", chapter: 2, text: "‘A Bird Came Down the Walk’ was written by:", options: ["William Blake", "Emily Dickinson", "Langston Hughes", "Robert Hayden"], correct: 1, explanation: "It is one of Emily Dickinson’s best-known nature poems.", difficulty: "easy" },
  { subjectId: "eng", chapter: 3, text: "Apollo 11 landed people on the Moon in:", options: ["1959", "1965", "1969", "1972"], correct: 2, explanation: "Neil Armstrong and Buzz Aldrin landed on 20 July 1969.", difficulty: "easy" },
  { subjectId: "eng", chapter: 5, text: "‘The Echoing Green’ comes from which collection by William Blake?", options: ["Songs of Innocence", "Lyrical Ballads", "Leaves of Grass", "The Waste Land"], correct: 0, explanation: "Blake published Songs of Innocence in 1789.", difficulty: "hard" },
  { subjectId: "eng", chapter: 8, text: "Change to passive: ‘She wrote a letter.’", options: ["A letter was written by her.", "A letter is written by her.", "A letter has written by her.", "A letter was wrote by her."], correct: 0, explanation: "Past simple passive uses ‘was/were’ with the past participle." },
  { subjectId: "eng", chapter: 9, text: "‘The wind whispered through the trees’ is an example of:", options: ["Simile", "Personification", "Hyperbole", "Alliteration only"], correct: 1, explanation: "Whispering is a human action given to the wind." },
  { subjectId: "eng", chapter: 13, text: "‘The End of the Beginning’ is a one-act play by:", options: ["Sean O’Casey", "G. B. Shaw", "Oscar Wilde", "J. M. Synge"], correct: 0, explanation: "Sean O’Casey was an Irish dramatist." },

  { subjectId: "isl", chapter: 0, text: "قرآن مجید کی سورتوں کی کل تعداد کتنی ہے؟", options: ["110", "112", "114", "120"], correct: 2, explanation: "قرآن مجید میں 114 سورتیں ہیں۔", difficulty: "easy" },
  { subjectId: "isl", chapter: 1, text: "صحاح ستہ سے کتنی کتب حدیث مراد ہیں؟", options: ["چار", "پانچ", "چھ", "سات"], correct: 2, explanation: "صحاح ستہ حدیث کی چھ مشہور کتابوں کا مجموعہ ہے۔", difficulty: "easy" },
  { subjectId: "isl", chapter: 4, text: "وحی لانے کی ذمہ داری کس فرشتے کی تھی؟", options: ["حضرت میکائیل علیہ السلام", "حضرت جبرائیل علیہ السلام", "حضرت اسرافیل علیہ السلام", "حضرت عزرائیل علیہ السلام"], correct: 1, explanation: "حضرت جبرائیل علیہ السلام انبیائے کرام علیہم السلام تک وحی لاتے تھے۔", difficulty: "easy" },
  { subjectId: "isl", chapter: 5, text: "زبور کس نبی پر نازل ہوئی؟", options: ["حضرت موسیٰ علیہ السلام", "حضرت عیسیٰ علیہ السلام", "حضرت داؤد علیہ السلام", "حضرت ابراہیم علیہ السلام"], correct: 2, explanation: "زبور حضرت داؤد علیہ السلام پر نازل ہوئی۔", difficulty: "easy" },
  { subjectId: "isl", chapter: 8, text: "سونے، چاندی اور نقدی پر زکوٰۃ کی شرح کتنی ہے؟", options: ["ڈھائی فیصد", "پانچ فیصد", "دس فیصد", "بیس فیصد"], correct: 0, explanation: "نصاب پورا ہونے اور سال گزرنے پر ڈھائی فیصد زکوٰۃ واجب ہے۔" },
  { subjectId: "isl", chapter: 9, text: "روزے کس سن ہجری میں فرض ہوئے؟", options: ["یکم ہجری", "دو ہجری", "پانچ ہجری", "نو ہجری"], correct: 1, explanation: "رمضان کے روزے 2 ہجری میں فرض ہوئے۔" },
  { subjectId: "isl", chapter: 21, text: "پہلے خلیفہ راشد کون تھے؟", options: ["حضرت عمر رضی اللہ عنہ", "حضرت ابوبکر صدیق رضی اللہ عنہ", "حضرت عثمان رضی اللہ عنہ", "حضرت علی رضی اللہ عنہ"], correct: 1, explanation: "حضرت ابوبکر صدیق رضی اللہ عنہ 11 ہجری میں خلیفہ بنے۔", difficulty: "easy" },

  { subjectId: "urd", chapter: 0, text: "جس نظم میں اللہ تعالیٰ کی تعریف کی جائے اسے کیا کہتے ہیں؟", options: ["نعت", "حمد", "قصیدہ", "مرثیہ"], correct: 1, explanation: "حمد اللہ تعالیٰ کی اور نعت رسول اکرم ﷺ کی تعریف میں کہی جاتی ہے۔", difficulty: "easy" },
  { subjectId: "urd", chapter: 4, text: "اردو مکتوب نگاری میں بے تکلف مکالماتی انداز کس نے متعارف کرایا؟", options: ["مرزا غالب", "سرسید احمد خان", "شبلی نعمانی", "حالی"], correct: 0, explanation: "غالب نے مراسلے کو مکالمہ بنا دیا۔" },
  { subjectId: "urd", chapter: 8, text: "افسانہ ”نیا قانون“ کے مصنف کون ہیں؟", options: ["پریم چند", "سعادت حسن منٹو", "کرشن چندر", "احمد ندیم قاسمی"], correct: 1, explanation: "”نیا قانون“ سعادت حسن منٹو کا مشہور افسانہ ہے جس کا مرکزی کردار منگو کوچوان ہے۔", difficulty: "easy" },
  { subjectId: "urd", chapter: 17, text: "غزل کے پہلے شعر کو کیا کہتے ہیں؟", options: ["مقطع", "مطلع", "ردیف", "قافیہ"], correct: 1, explanation: "مطلع کے دونوں مصرعے عموماً ہم قافیہ ہوتے ہیں۔", difficulty: "easy" },
  { subjectId: "urd", chapter: 17, text: "غزل کا وہ آخری شعر جس میں شاعر اپنا تخلص لائے، کیا کہلاتا ہے؟", options: ["مطلع", "مقطع", "بیت الغزل", "حسن مطلع"], correct: 1, explanation: "مقطع میں شاعر اپنا تخلص استعمال کرتا ہے۔", difficulty: "easy" },
  { subjectId: "urd", chapter: 17, text: "”خدائے سخن“ کس شاعر کو کہا جاتا ہے؟", options: ["میر تقی میر", "مرزا غالب", "علامہ اقبال", "داغ دہلوی"], correct: 0, explanation: "میر تقی میر کو خدائے سخن کہا جاتا ہے۔" },
  { subjectId: "urd", chapter: 21, text: "”خوشبو“ کس شاعرہ کا پہلا شعری مجموعہ ہے؟", options: ["ادا جعفری", "پروین شاکر", "کشور ناہید", "فہمیدہ ریاض"], correct: 1, explanation: "پروین شاکر کا پہلا مجموعہ ”خوشبو“ 1976ء میں شائع ہوا۔" },
];
