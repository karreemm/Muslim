export interface Reciter {
  id: string;
  NameEn: string;
  NameAr: string;
  /** Smallest bitrate available on the original audio CDN. */
  audioBitrate: number;
}

export const reciters: Reciter[] = [
  {
    id: "ar.abdullahbasfar",
    NameEn: "Abdullah Basfar",
    NameAr: "عبد الله بصفر",
    audioBitrate: 64,
  },
  {
    id: "ar.abdurrahmaansudais",
    NameEn: "Abdurrahman Al-Sudais",
    NameAr: "عبدالرحمن السديس",
    audioBitrate: 64,
  },
  {
    id: "ar.shaatree",
    NameEn: "Abu Bakr Ash-Shaatree",
    NameAr: "أبو بكر الشاطري",
    audioBitrate: 64,
  },
  {
    id: "ar.ahmedajamy",
    NameEn: "Ahmed Al-Ajamy",
    NameAr: "أحمد العجمي",
    audioBitrate: 64,
  },
  {
    id: "ar.alafasy",
    NameEn: "Mishary Alafasy",
    NameAr: "مشاري العفاسي",
    audioBitrate: 64,
  },
  {
    id: "ar.hanirifai",
    NameEn: "Hani Rifai",
    NameAr: "هاني الرفاعي",
    audioBitrate: 64,
  },
  {
    id: "ar.husarymujawwad",
    NameEn: "Mahmoud Al-Husary (Mujawwad)",
    NameAr: "محمود الحصري (المجود)",
    audioBitrate: 64,
  },
  {
    id: "ar.hudhaify",
    NameEn: "Ali Al-Hudhaify",
    NameAr: "علي الحذيفي",
    audioBitrate: 64,
  },
  {
    id: "ar.ibrahimakhbar",
    NameEn: "Ibrahim Akhdar",
    NameAr: "إبراهيم الأخضر",
    audioBitrate: 32,
  },
  {
    id: "ar.mahermuaiqly",
    NameEn: "Maher Al Muaiqly",
    NameAr: "ماهر المعيقلي",
    audioBitrate: 64,
  },
  {
    id: "ar.muhammadayyoub",
    NameEn: "Muhammad Ayyoub",
    NameAr: "محمد أيوب",
    audioBitrate: 128,
  },
  {
    id: "ar.muhammadjibreel",
    NameEn: "Muhammad Jibreel",
    NameAr: "محمد جبريل",
    audioBitrate: 128,
  },
  {
    id: "ar.saoodshuraym",
    NameEn: "Saood bin Ibraaheem Ash-Shuraym",
    NameAr: "سعود الشريم",
    audioBitrate: 64,
  },
  {
    id: "ar.minshawi",
    NameEn: "Mohamed El-Minshawi",
    NameAr: "محمد المنشاوي",
    audioBitrate: 128,
  },
];
