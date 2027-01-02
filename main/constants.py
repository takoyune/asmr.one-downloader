import re
import logging
from logging.handlers import RotatingFileHandler
from pathlib import Path
from typing import Optional, List, Any, Dict, Tuple
from rich.console import Console
from rich.theme import Theme

APP_VERSION = "v2.0.10"
GITHUB_REPO = "takoyune/asmr.one-downloader"

WORK_CODE_PATTERN = re.compile(r"(?P<code>(?:(?P<prefix>RJ|VJ|BJ))?(?P<id>[\d]{6,}))", re.IGNORECASE)
RJ_PATTERN = WORK_CODE_PATTERN
CHUNK_SIZE = 1048576  # 1MB chunks for smoother throttling and progress
CONFIG_FILE = Path("config.json")
DB_FILE = Path("history.db")
LOG_FILE = Path("singularity.log")

# Canonical bilingual ASMR.ONE tag catalog with Japanese, Simplified Chinese, Traditional Chinese, and English aliases.
CURATED_BILINGUAL_TAGS: List[Dict[str, Any]] = [
    {"id": 1, "name": "耳かき", "en": "Ear Cleaning", "category": "ear", "count": 18500, "aliases": ("掏耳", "采耳", "掏耳朵", "採耳", "耳かき/掏耳")},
    {"id": 2, "name": "ささやき", "en": "Whispering", "category": "ear", "count": 22400, "aliases": ("耳语", "耳語", "悄悄话", "悄悄話", "低语", "低語", "耳边轻语", "耳邊輕語")},
    {"id": 3, "name": "バイノーラル/ダミヘ", "en": "Binaural / Dummy Head", "category": "ear", "count": 31000, "aliases": ("バイノーラル", "ダミヘ", "ダミーヘッド", "立体音響", "双声道", "雙聲道", "人头麦", "人頭麥", "双耳", "雙耳", "立体声", "立體聲", "环绕音", "環繞音", "binaural", "dummy head")},
    {"id": 4, "name": "耳舐め", "en": "Ear Licking", "category": "ear", "count": 16200, "aliases": ("舔耳", "耳舐", "舐耳", "舔耳朵")},
    {"id": 5, "name": "吐息", "en": "Breathing", "category": "ear", "count": 14100, "aliases": ("喘息", "呼吸声", "呼吸聲", "吐气", "吐氣", "耳边呼吸")},
    {"id": 6, "name": "ASMR", "en": "ASMR", "category": "ear", "count": 29500, "aliases": ("asmr", "音フェチ", "声音控", "聲音控")},
    {"id": 7, "name": "心音", "en": "Heartbeat", "category": "healing", "count": 6800, "aliases": ("心跳", "心跳声", "心跳聲")},
    {"id": 8, "name": "睡眠/安眠", "en": "Sleep / Good Night", "category": "healing", "count": 11900, "aliases": ("睡眠", "安眠", "おやすみ", "助眠", "哄睡", "入眠", "晚安")},
    {"id": 9, "name": "添い寝", "en": "Co-Sleeping", "category": "healing", "count": 12700, "aliases": ("陪睡", "同睡", "一起睡", "陪寝", "陪寢")},
    {"id": 10, "name": "膝枕", "en": "Lap Pillow", "category": "healing", "count": 9800, "aliases": ("膝枕", "大腿枕")},
    {"id": 11, "name": "癒し", "en": "Healing / Soothing", "category": "healing", "count": 19300, "aliases": ("治愈", "治癒", "疗愈", "療癒", "舒缓", "舒緩", "healing", "soothing")},
    {"id": 12, "name": "マッサージ", "en": "Massage", "category": "healing", "count": 7400, "aliases": ("按摩", "马杀鸡", "馬殺雞", "精油按摩", "オイルマッサージ")},
    {"id": 13, "name": "梵天", "en": "Bonten / Fluffy Pick", "category": "ear", "count": 5300, "aliases": ("鹅毛棒", "鵝毛棒", "毛绒耳勺", "毛絨耳勺", "绒毛耳勺")},
    {"id": 14, "name": "シャンプー", "en": "Shampoo / Hair Wash", "category": "healing", "count": 2100, "aliases": ("洗头", "洗頭", "洗发", "洗髮", "泡沫洗头")},
    {"id": 15, "name": "タッピング", "en": "Tapping", "category": "ear", "count": 3200, "aliases": ("敲击", "敲擊", "轻敲", "輕敲")},
    {"id": 16, "name": "恋人同士", "en": "Lovers / Couple", "category": "roleplay", "count": 15600, "aliases": ("恋人", "戀人", "情侣", "情侶", "夫妻", "热恋", "lovers", "couple")},
    {"id": 17, "name": "甘やかし", "en": "Pampering / Spoiling", "category": "roleplay", "count": 13400, "aliases": ("宠溺", "寵溺", "撒娇", "撒嬌", "溺爱", "溺愛", "哄宠", "甘えん坊")},
    {"id": 18, "name": "お姉さん", "en": "Older Sister", "category": "roleplay", "count": 14800, "aliases": ("御姐", "禦姐", "大姐姐", "姐姐", "姊姊", "おねえさん")},
    {"id": 19, "name": "幼なじみ", "en": "Childhood Friend", "category": "roleplay", "count": 8900, "aliases": ("青梅竹马", "青梅竹馬", "幼驯染", "幼馴染")},
    {"id": 20, "name": "メイド", "en": "Maid", "category": "roleplay", "count": 6100, "aliases": ("女仆", "女僕")},
    {"id": 21, "name": "ツンデレ", "en": "Tsundere", "category": "roleplay", "count": 7200, "aliases": ("傲娇", "傲嬌")},
    {"id": 22, "name": "ヤンデレ", "en": "Yandere", "category": "roleplay", "count": 5400, "aliases": ("病娇", "病嬌")},
    {"id": 23, "name": "ケモミミ", "en": "Animal Ears", "category": "roleplay", "count": 8300, "aliases": ("兽耳", "獸耳", "猫耳", "貓耳", "狐耳", "犬耳", "兔耳", "獣耳")},
    {"id": 24, "name": "純愛", "en": "Pure Love", "category": "roleplay", "count": 14200, "aliases": ("纯爱", "纯爱向", "純愛向", "纯爱恋人")},
    {"id": 25, "name": "催眠音声", "en": "Hypnosis Voice", "category": "roleplay", "count": 6900, "aliases": ("催眠", "催眠音频", "催眠音頻", "暗示", "洗脑", "洗腦", "脳イキ")},
    {"id": 26, "name": "シチュエーション", "en": "Situation / Roleplay", "category": "roleplay", "count": 11500, "aliases": ("情景剧", "情景劇", "角色扮演", "情境音声", "状況ボイス")},
    {"id": 27, "name": "ダウナー", "en": "Cool / Low-Energy", "category": "roleplay", "count": 3900, "aliases": ("阴郁", "陰鬱", "低气压", "低氣壓", "慵懒", "慵懶", "クーデレ", "无口", "無口", "高冷", "高冷攻")},
    {"id": 28, "name": "NTR", "en": "Netorare / NTR", "category": "other", "count": 4600, "aliases": ("寝取られ", "寝取", "寢取", "绿帽", "綠帽", "ntr")},
    {"id": 30, "name": "耳ふー", "en": "Ear Blowing", "category": "ear", "count": 6400, "aliases": ("吹耳", "往耳朵吹气", "對耳朵吹氣", "耳吹")},
    {"id": 31, "name": "耳責め", "en": "Ear Teasing / Stimulation", "category": "ear", "count": 8200, "aliases": ("玩弄耳朵", "耳责", "耳責", "耳廓挑逗", "耳朵爱抚")},
    {"id": 32, "name": "水音/リップ音", "en": "Water / Lip Sounds", "category": "ear", "count": 5100, "aliases": ("リップ音", "水音", "吻音", "水声", "水聲", "亲吻音", "咀嚼音", "口腔音")},
    {"id": 33, "name": "キス", "en": "Kissing", "category": "roleplay", "count": 7800, "aliases": ("接吻", "亲吻", "親吻", "kiss")},
    {"id": 34, "name": "フェラ", "en": "Blowjob / Fellatio", "category": "other", "count": 9200, "aliases": ("フェラチオ", "口交", "口活", "口爆", "イラマチオ", "深喉")},
    {"id": 35, "name": "耳フェラ", "en": "Ear Fellatio", "category": "ear", "count": 3800, "aliases": ("耳口交", "含耳", "深含耳朵")},
    {"id": 36, "name": "手コキ", "en": "Handjob", "category": "other", "count": 7400, "aliases": ("手交", "手淫", "手活", "打手枪", "打手槍", "hand job")},
    {"id": 37, "name": "パイズリ", "en": "Titjob / Paizuri", "category": "other", "count": 6600, "aliases": ("乳交", "胸交", "夹胸")},
    {"id": 38, "name": "足コキ", "en": "Footjob", "category": "other", "count": 3400, "aliases": ("足交", "脚交", "腳交", "丝袜足交", "絲襪足交")},
    {"id": 39, "name": "素股", "en": "Intercrural / Thighjob", "category": "other", "count": 2900, "aliases": ("磨蹭", "股间摩擦", "股間摩擦")},
    {"id": 40, "name": "中出し", "en": "Creampie", "category": "other", "count": 9100, "aliases": ("中出", "内射", "內射", "internal cumshot")},
    {"id": 41, "name": "巨乳", "en": "Big Breasts", "category": "other", "count": 11200, "aliases": ("爆乳", "大胸", "美乳", "おっぱい", "胸部")},
    {"id": 42, "name": "貧乳", "en": "Small Breasts", "category": "other", "count": 4800, "aliases": ("微乳", "贫乳", "貧乳", "平胸")},
    {"id": 43, "name": "ロリ", "en": "Loli", "category": "roleplay", "count": 5900, "aliases": ("萝莉", "蘿莉", "つるぺた")},
    {"id": 44, "name": "妹", "en": "Younger Sister", "category": "roleplay", "count": 7600, "aliases": ("妹妹", "义妹", "義妹", "実妹", "親妹")},
    {"id": 45, "name": "先輩/後輩", "en": "Senior / Junior", "category": "roleplay", "count": 6200, "aliases": ("先輩", "後輩", "前辈", "前輩", "后辈", "後輩", "学姐", "學姐", "学妹", "學妹", "junior / senior", "junior / senior (at work)")},
    {"id": 46, "name": "人妻", "en": "Married Woman", "category": "roleplay", "count": 6100, "aliases": ("少妇", "少婦", "熟女", "妈妈", "媽媽", "母亲", "母親", "お母さん", "ママ")},
    {"id": 47, "name": "お嬢様", "en": "Rich Lady / Ojou-sama", "category": "roleplay", "count": 2400, "aliases": ("大小姐", "千金", "お嬢様")},
    {"id": 48, "name": "先生/教師", "en": "Teacher", "category": "roleplay", "count": 3200, "aliases": ("先生", "教師", "老师", "老師", "女教师", "女教師", "家庭教師")},
    {"id": 49, "name": "ナース", "en": "Nurse", "category": "roleplay", "count": 2800, "aliases": ("护士", "護士", "看护", "看護")},
    {"id": 50, "name": "エルフ", "en": "Elf / Fairy", "category": "roleplay", "count": 3500, "aliases": ("精灵", "精靈", "妖精")},
    {"id": 51, "name": "淫語", "en": "Dirty Talk", "category": "other", "count": 10500, "aliases": ("淫语", "色情话", "色情話", "下流话", "挑逗话语")},
    {"id": 52, "name": "言葉責め", "en": "Verbal Humiliation / Teasing", "category": "other", "count": 5600, "aliases": ("言语侵犯", "言語侵犯", "言语责备", "言語責備", "语言羞辱", "語言羞辱", "言语挑逗", "毒舌")},
    {"id": 53, "name": "オナニー", "en": "Masturbation", "category": "other", "count": 7900, "aliases": ("自慰", "自摸", "オナサポ", "寸止め", "自慰支持", "射精管理")},
    {"id": 54, "name": "主観", "en": "First-Person / POV", "category": "roleplay", "count": 6400, "aliases": ("主观视角", "主觀視角", "第一人称", "第一人稱")},
    {"id": 55, "name": "ハーレム", "en": "Harem / Multiple Voices", "category": "roleplay", "count": 3100, "aliases": ("后宫", "後宮", "多声优", "多聲優", "複数", "双人", "雙人")},
    {"id": 56, "name": "百合", "en": "Yuri / Girls Love", "category": "roleplay", "count": 2700, "aliases": ("女性向", "gl", "女同")},
    {"id": 57, "name": "ファンタジー", "en": "Fantasy", "category": "roleplay", "count": 5100, "aliases": ("奇幻", "幻想", "异世界", "異世界", "魔法")},
    {"id": 58, "name": "日常/生活", "en": "Daily Life / Slice of Life", "category": "roleplay", "count": 4700, "aliases": ("日常", "生活", "同居", "同棲", "新婚")},
    {"id": 59, "name": "逆レ/S女", "en": "Femdom", "category": "other", "count": 6300, "aliases": ("痴女", "ドS", "S女", "女王", "抖S", "调教", "調教", "逆调教")},
    {"id": 60, "name": "マゾ/M", "en": "Submissive / Masochist", "category": "other", "count": 3900, "aliases": ("抖M", "受虐", "マゾ", "ドM", "被虐")},
    {"id": 61, "name": "敬語", "en": "Polite / Formal Speech", "category": "roleplay", "count": 3600, "aliases": ("敬语", "敬語", "礼貌语", "formal speech")},
    {"id": 62, "name": "方言", "en": "Dialect / Kansai-ben", "category": "roleplay", "count": 2900, "aliases": ("方言", "关西腔", "關西腔", "関西弁")},
    {"id": 63, "name": "環境音", "en": "Ambient / Environmental Sound", "category": "healing", "count": 4400, "aliases": ("环境音", "環境音", "自然音", "雨声", "雨聲", "篝火", "焚き火")},
    {"id": 64, "name": "ストッキング", "en": "Stockings / Tights", "category": "other", "count": 3300, "aliases": ("丝袜", "絲襪", "黑丝", "黑絲", "白丝", "白絲", "タイツ", "パンスト")},
    {"id": 65, "name": "母乳", "en": "Breast Milk / Lactation", "category": "other", "count": 2200, "aliases": ("哺乳", "喂奶", "餵奶")},
    {"id": 66, "name": "ビッチ", "en": "Slutty / Provocative", "category": "other", "count": 3100, "aliases": ("荡妇", "蕩婦", "碧池", "婊子", "娼妇", "娼婦", "淫乱", "淫亂", "bitch / slut")},
    {"id": 67, "name": "異種姦/魔物娘", "en": "Monster Girl / Interspecies", "category": "roleplay", "count": 2600, "aliases": ("魔物娘", "异种", "異種", "异种奸", "異種姦", "人外", "人外娘", "魅魔", "interspecies sex")},
    {"id": 68, "name": "初体験", "en": "First Experience", "category": "roleplay", "count": 3100, "aliases": ("初体验", "初體驗", "初次")},
    {"id": 69, "name": "ラブラブ/あまあま", "en": "Lovey Dovey / Sweet Love", "category": "roleplay", "count": 10800, "aliases": ("ラブラブ", "あまあま", "甜爱", "甜蜜", "甜腻", "甜膩", "恩爱", "恩愛", "撒糖", "甜蜜恋人", "sweet love")},
    {"id": 70, "name": "潮吹き", "en": "Squirting", "category": "other", "count": 3400, "aliases": ("潮吹", "失禁")},
    {"id": 71, "name": "メスガキ", "en": "Mesugaki / Bratty", "category": "roleplay", "count": 2800, "aliases": ("雌小鬼", "小恶魔", "小惡魔")},
    {"id": 72, "name": "無表情", "en": "Expressionless / Stoic", "category": "roleplay", "count": 2400, "aliases": ("无表情", "面瘫", "面癱", "冰山")},
    {"id": 73, "name": "勝気/強気", "en": "Assertive / Dominant Woman", "category": "roleplay", "count": 3200, "aliases": ("强势女", "強勢女", "强势", "強勢", "勝気", "強気")},
    {"id": 74, "name": "アットホーム", "en": "Heartwarming / Cozy", "category": "healing", "count": 2100, "aliases": ("温馨", "溫馨", "暖心")},
    {"id": 75, "name": "感動", "en": "Emotional / Touching", "category": "healing", "count": 1900, "aliases": ("感动", "感人")},
    {"id": 76, "name": "SF", "en": "Sci-Fi", "category": "roleplay", "count": 2300, "aliases": ("科幻", "サイエンスフィクション", "近未来")},
    {"id": 77, "name": "萌え", "en": "Moe / Cute", "category": "roleplay", "count": 4100, "aliases": ("萌", "可爱", "可愛")},
    {"id": 78, "name": "ボクっ娘", "en": "Bokukko / Boyish Pronoun", "category": "roleplay", "count": 1600, "aliases": ("男性自称少女/僕娘", "男性自称少女", "僕娘", "仆娘")},
    {"id": 79, "name": "ロリババア", "en": "Legal Loli / Ageless", "category": "roleplay", "count": 1800, "aliases": ("萝莉老太婆", "蘿莉老太婆", "萝莉老婆婆", "蘿莉老婆婆", "合法萝莉", "合法蘿莉")},
    {"id": 80, "name": "誘惑", "en": "Seduction / Temptation", "category": "roleplay", "count": 5100, "aliases": ("色诱", "色誘", "诱惑", "魅惑")},
    {"id": 81, "name": "ハッピーエンド", "en": "Happy Ending", "category": "roleplay", "count": 3600, "aliases": ("皆大欢喜", "皆大歡喜", "大团圆", "幸福结局")},
    {"id": 82, "name": "男性受け", "en": "Male Submissive", "category": "other", "count": 3100, "aliases": ("男性受", "男受", "男受け")},
    {"id": 83, "name": "童貞", "en": "Virgin (Male)", "category": "other", "count": 2700, "aliases": ("童贞", "处男", "處男")},
    {"id": 84, "name": "妊娠", "en": "Pregnancy", "category": "other", "count": 2900, "aliases": ("怀孕", "懷孕", "受孕")},
    {"id": 85, "name": "アナル", "en": "Anal", "category": "other", "count": 3800, "aliases": ("肛交", "后庭", "後庭")},
    {"id": 86, "name": "近親相姦", "en": "Incest / Taboo Family", "category": "other", "count": 4300, "aliases": ("近亲相奸", "近親", "骨科")},
    {"id": 87, "name": "連続絶頂", "en": "Multiple Orgasms", "category": "other", "count": 4500, "aliases": ("连续高潮", "連續高潮", "多重高潮")},
    {"id": 88, "name": "快楽堕ち", "en": "Addicted to Pleasure", "category": "other", "count": 3700, "aliases": ("沉迷快乐", "沉迷快樂", "堕落", "墮落")},
    {"id": 89, "name": "強姦/強制", "en": "Non-Con / Forced", "category": "other", "count": 2500, "aliases": ("强奸", "強姦", "强制", "強制", "強姦", "レイプ")},
    {"id": 90, "name": "逆レイプ", "en": "Reverse Forced / Woman on Top", "category": "other", "count": 3400, "aliases": ("逆强奸/女上男", "逆强奸", "逆強姦", "女上男", "逆推")},
    {"id": 91, "name": "非本番", "en": "No Penetration", "category": "other", "count": 1900, "aliases": ("无本番", "無本番", "非本番")},
    {"id": 92, "name": "無逆転", "en": "No Role Reversal", "category": "other", "count": 1500, "aliases": ("无逆转", "無逆轉")},
    {"id": 93, "name": "乳首責め", "en": "Nipple Play / Teasing", "category": "other", "count": 4800, "aliases": ("乳头刺激", "乳頭刺激", "乳首", "玩弄乳头", "玩弄乳頭")},
    {"id": 94, "name": "獣人/ケモノ", "en": "Furry / Beastkin", "category": "roleplay", "count": 2200, "aliases": ("兽人", "獸人", "獣人", "ケモノ", "兽娘", "獸娘")},
    {"id": 95, "name": "浮気/不倫", "en": "Cheating / Affair", "category": "other", "count": 2900, "aliases": ("出轨", "出軌", "不伦", "不倫", "外遇", "浮気")},
    {"id": 96, "name": "ごっくん", "en": "Swallowing / Gokkun", "category": "other", "count": 2600, "aliases": ("吞精", "饮精", "飲精", "精飲")},
    {"id": 97, "name": "アヘ顔/喘ぎ", "en": "Ecstasy Moans / Ahegao", "category": "other", "count": 3500, "aliases": ("啊哦淫叫", "阿黑颜", "阿黑顏", "娇喘", "嬌喘", "淫叫", "アヘ顔", "喘ぎ")},
    {"id": 98, "name": "処女", "en": "Virgin", "category": "roleplay", "count": 4200, "aliases": ("处女", "處女")},
    {"id": 99, "name": "娘", "en": "Daughter", "category": "roleplay", "count": 2400, "aliases": ("女儿", "女兒", "爱女", "愛女")},
    {"id": 100, "name": "姉妹", "en": "Sisters", "category": "roleplay", "count": 3800, "aliases": ("姐妹", "姊妹", "双子", "雙子")},
    {"id": 101, "name": "少女", "en": "Young Girl / Shoujo", "category": "roleplay", "count": 5200, "aliases": ("美少女", "女孩")},
    {"id": 102, "name": "拘束/緊縛", "en": "Bondage / Restraint", "category": "other", "count": 4600, "aliases": ("捆绑", "捆綁", "拘束", "紧缚", "緊縛")},
    {"id": 103, "name": "触手", "en": "Tentacles", "category": "other", "count": 3100, "aliases": ("触手", "觸手")},
    {"id": 104, "name": "輪姦", "en": "Gangbang / Multiple Partners", "category": "other", "count": 2100, "aliases": ("轮奸", "輪姦", "群交")},
    {"id": 105, "name": "露出", "en": "Exhibitionism / Public", "category": "other", "count": 2800, "aliases": ("露出", "户外", "戶外", "野外")},
    {"id": 106, "name": "制服/学園", "en": "Uniform / School", "category": "roleplay", "count": 6900, "aliases": ("校园", "校園", "学园", "學園", "学生", "學生", "制服", "jk", "JK")},
    {"id": 107, "name": "未亡人", "en": "Widow", "category": "roleplay", "count": 1700, "aliases": ("寡妇", "寡婦")},
    {"id": 108, "name": "巫女", "en": "Shrine Maiden / Miko", "category": "roleplay", "count": 2300, "aliases": ("巫女",)},
    {"id": 109, "name": "悪魔/サキュバス", "en": "Demon / Succubus", "category": "roleplay", "count": 4400, "aliases": ("悪魔", "サキュバス", "恶魔", "惡魔", "魔鬼")},
    {"id": 110, "name": "吸血鬼", "en": "Vampire", "category": "roleplay", "count": 2100, "aliases": ("吸血鬼",)},
    {"id": 111, "name": "職場/OL", "en": "Office / OL", "category": "roleplay", "count": 3400, "aliases": ("职场", "職場", "办公室", "辦公室", "ol")},
    {"id": 112, "name": "颓废/背德", "ja": "退廃/背徳", "zh_cn": "颓废/背德", "zh_tw": "頹廢/背德", "en": "Decadent / Immoral", "category": "other", "count": 2859, "aliases": ("退廃/背徳/インモラル", "退廃", "背徳", "インモラル", "颓废", "背德")},
    {"id": 113, "name": "乙女向", "ja": "乙女向け", "zh_cn": "乙女向", "zh_tw": "乙女向", "en": "Otome / Female-Oriented", "category": "roleplay", "count": 2234, "aliases": ("乙女向け", "乙女")},
    {"id": 114, "name": "大叔", "ja": "おやじ", "zh_cn": "大叔", "zh_tw": "大叔", "en": "Middle-Aged Man / Ojisan", "category": "roleplay", "count": 64, "aliases": ("おやじ", "オヤジ", "おじさん")},
    {"id": 115, "name": "無理矢理", "ja": "無理矢理", "zh_cn": "强行", "zh_tw": "強行", "en": "Forced / Against Will", "category": "other", "count": 31, "aliases": ("無理やり", "强行")},
    {"id": 116, "name": "変態", "ja": "変態", "zh_cn": "变态", "zh_tw": "變態", "en": "Perverted", "category": "other", "count": 19, "aliases": ("变态", "變態")},
    {"id": 117, "name": "恥辱", "ja": "恥辱", "zh_cn": "耻辱", "zh_tw": "恥辱", "en": "Humiliation / Shame", "category": "other", "count": 13, "aliases": ("耻辱",)},
    {"id": 118, "name": "TRPGシナリオ", "ja": "TRPGシナリオ", "zh_cn": "TRPG剧本", "zh_tw": "TRPG劇本", "en": "TRPG Scenario", "category": "other", "count": 11, "aliases": ("TRPG剧本", "TRPG劇本")},
    {"id": 119, "name": "アブノーマル", "ja": "アブノーマル", "zh_cn": "异常癖好", "zh_tw": "異常癖好", "en": "Abnormal / Kinky", "category": "other", "count": 9, "aliases": ("异常癖好",)},
    {"id": 120, "name": "男無", "ja": "男無", "zh_cn": "无男性", "zh_tw": "無男性", "en": "No Males", "category": "other", "count": 8, "aliases": ("无男性", "無男性")},
    {"id": 121, "name": "年下攻", "ja": "年下攻め", "zh_cn": "年下攻", "zh_tw": "年下攻", "en": "Younger Top / Dominant", "category": "roleplay", "count": 8, "aliases": ("年下攻め",)},
    {"id": 122, "name": "素材集", "ja": "素材集", "zh_cn": "素材集", "zh_tw": "素材集", "en": "Asset / Material Pack", "category": "other", "count": 7, "aliases": ("素材",)},
    {"id": 123, "name": "しっぽ", "ja": "しっぽ", "zh_cn": "尾巴", "zh_tw": "尾巴", "en": "Tail", "category": "other", "count": 6, "aliases": ("尻尾", "尾巴")},
    {"id": 124, "name": "铁路", "ja": "鉄道", "zh_cn": "铁路", "zh_tw": "鐵路", "en": "Railway / Train", "category": "other", "count": 5, "aliases": ("鉄道", "鐵路")},
    {"id": 125, "name": "自我启发", "ja": "自己啓発", "zh_cn": "自我启发", "zh_tw": "自我啟發", "en": "Self-Improvement", "category": "healing", "count": 3, "aliases": ("自己啓発", "自我啟發")},
    {"id": 126, "name": "有声书", "ja": "オーディオブック", "zh_cn": "有声书", "zh_tw": "有聲書", "en": "Audiobook", "category": "other", "count": 3, "aliases": ("オーディオブック", "有聲書")},
    {"id": 127, "name": "同性愛者", "ja": "同性愛者", "zh_cn": "同性恋者", "zh_tw": "同性戀者", "en": "Same-Sex / LGBTQ+", "category": "roleplay", "count": 3, "aliases": ("同性恋者", "同性戀者")},
    {"id": 128, "name": "電波", "ja": "電波", "zh_cn": "电波系", "zh_tw": "電波系", "en": "Denpa / Quirky", "category": "other", "count": 2, "aliases": ("电波", "电波系", "電波系")},
    {"id": 129, "name": "羽根", "ja": "羽根", "zh_cn": "羽毛", "zh_tw": "羽毛", "en": "Feathers / Wings", "category": "other", "count": 2, "aliases": ("羽毛", "羽")},
    {"id": 130, "name": "占卜", "ja": "占い", "zh_cn": "占卜", "zh_tw": "占卜", "en": "Fortune-Telling", "category": "other", "count": 2, "aliases": ("占い",)},
    {"id": 131, "name": "出会い", "ja": "出会い", "zh_cn": "邂逅", "zh_tw": "邂逅", "en": "Chance Encounter", "category": "roleplay", "count": 2, "aliases": ("邂逅", "相遇")},
    {"id": 132, "name": "ヤキモチ", "ja": "ヤキモチ", "zh_cn": "吃醋", "zh_tw": "吃醋", "en": "Jealousy", "category": "roleplay", "count": 2, "aliases": ("焼き餅", "嫉妬", "吃醋")},
    {"id": 133, "name": "ベタ/コテコテ", "ja": "ベタ/コテコテ", "zh_cn": "经典/老套", "zh_tw": "經典/老套", "en": "Classic / Cliché", "category": "other", "count": 2, "aliases": ("ベタ", "コテコテ", "经典", "老套")},
    {"id": 134, "name": "芸能", "ja": "芸能", "zh_cn": "演艺/娱乐", "zh_tw": "演藝/娛樂", "en": "Entertainment / Showbiz", "category": "other", "count": 1, "aliases": ("演艺", "演藝", "娱乐")},
    {"id": 135, "name": "儿童绘本", "ja": "児童絵本", "zh_cn": "儿童绘本", "zh_tw": "兒童繪本", "en": "Children's Picture Book", "category": "other", "count": 1, "aliases": ("児童絵本", "兒童繪本")},
]


def iter_tag_alias_keys(texts: List[str], *, split_slash: bool = True) -> List[str]:
    """Return normalized lowercase lookup keys, optionally expanding slash-separated variants."""
    keys: List[str] = []
    for raw in texts:
        clean = str(raw or "").strip().lower()
        if not clean:
            continue
        keys.append(clean)
        if split_slash:
            for part in clean.split("/"):
                part_clean = part.strip()
                if len(part_clean) >= 2 and part_clean != clean:
                    keys.append(part_clean)
    return keys


def _build_curated_tag_indexes() -> tuple[Dict[str, Dict[str, Any]], Dict[str, Dict[str, Any]]]:
    by_name: Dict[str, Dict[str, Any]] = {}
    by_alias: Dict[str, Dict[str, Any]] = {}
    for entry in CURATED_BILINGUAL_TAGS:
        by_name[entry["name"]] = entry
        for key in iter_tag_alias_keys([entry["name"], *entry.get("aliases", ())], split_slash=True):
            by_alias.setdefault(key, entry)
        for key in iter_tag_alias_keys([entry["en"]], split_slash=False):
            by_alias.setdefault(key, entry)
    return by_name, by_alias


_CURATED_TAG_BY_NAME, _CURATED_TAG_BY_ALIAS = _build_curated_tag_indexes()


def normalize_work_code(value: str) -> Optional[str]:
    """Return a normalized DLsite work code, preserving RJ/VJ prefixes when present."""
    match = WORK_CODE_PATTERN.search(value)
    if not match:
        return None
    return match.group("code").upper()


def find_canonical_tag_entry(text: str) -> Optional[Dict[str, Any]]:
    """Find a curated canonical tag entry matching any Japanese, Chinese, or English alias."""
    clean = str(text or "").strip()
    if not clean:
        return None
    exact = _CURATED_TAG_BY_NAME.get(clean)
    if exact is not None:
        return exact
    low = clean.lower()
    if low in _CURATED_TAG_BY_ALIAS:
        return _CURATED_TAG_BY_ALIAS[low]
    for part in low.split("/"):
        part_clean = part.strip()
        if part_clean and part_clean in _CURATED_TAG_BY_ALIAS:
            return _CURATED_TAG_BY_ALIAS[part_clean]
    return None


_KANA_RE = re.compile(r"[\u3040-\u30FF]")
_NON_ASCII_RE = re.compile(r"[^\x00-\x7F]")


def _pick_i18n_name(i18n: Optional[Dict[str, Any]], prefixes: Tuple[str, ...]) -> str:
    if not isinstance(i18n, dict):
        return ""
    for prefix in prefixes:
        exact = i18n.get(prefix)
        if isinstance(exact, dict) and exact.get("name"):
            return str(exact["name"]).strip()
    for key, val in i18n.items():
        low = str(key).lower()
        if any(low == p or low.startswith(p) for p in prefixes) and isinstance(val, dict) and val.get("name"):
            return str(val["name"]).strip()
    return ""


def _extract_curated_locale_labels(matched: Dict[str, Any]) -> Dict[str, str]:
    en_val = str(matched.get("en") or "").strip()
    ja_val = str(matched.get("ja") or matched.get("name") or "").strip()
    zh_cn_val = str(matched.get("zh_cn") or "").strip()
    zh_tw_val = str(matched.get("zh_tw") or "").strip()

    if not zh_cn_val or not zh_tw_val:
        hanzi_aliases = [
            str(alias).strip()
            for alias in matched.get("aliases", ())
            if str(alias).strip()
            and _NON_ASCII_RE.search(str(alias))
            and not _KANA_RE.search(str(alias))
        ]
        if not zh_cn_val:
            zh_cn_val = hanzi_aliases[0] if hanzi_aliases else ja_val
        if not zh_tw_val:
            zh_tw_val = hanzi_aliases[1] if len(hanzi_aliases) > 1 else zh_cn_val

    return {
        "en": en_val,
        "ja": ja_val,
        "zh_cn": zh_cn_val,
        "zh_tw": zh_tw_val,
    }


def resolve_tag_translations(raw_name: str, i18n: Optional[Dict[str, Any]] = None) -> Dict[str, str]:
    """Resolve EN, JA, zh-CN, and zh-TW display labels from i18n metadata and curated aliases."""
    en_val = _pick_i18n_name(i18n, ("en-us", "en-gb", "en"))
    ja_val = _pick_i18n_name(i18n, ("ja-jp", "ja"))
    zh_cn_val = _pick_i18n_name(i18n, ("zh-cn", "zh-hans", "zh-sg"))
    zh_tw_val = _pick_i18n_name(i18n, ("zh-tw", "zh-hant", "zh-hk"))

    candidates: List[str] = [raw_name]
    if isinstance(i18n, dict):
        for val in i18n.values():
            if isinstance(val, dict) and val.get("name"):
                candidates.append(str(val["name"]).strip())

    for candidate in candidates:
        matched = find_canonical_tag_entry(candidate)
        if matched is not None:
            curated = _extract_curated_locale_labels(matched)
            en_val = en_val or curated["en"]
            ja_val = ja_val or curated["ja"]
            zh_cn_val = zh_cn_val or curated["zh_cn"]
            zh_tw_val = zh_tw_val or curated["zh_tw"]
            break

    return {
        "en": en_val,
        "ja": ja_val,
        "zh_cn": zh_cn_val,
        "zh_tw": zh_tw_val,
    }


def resolve_tag_english(raw_name: str, i18n: Optional[Dict[str, Any]] = None) -> str:
    """Resolve an English display label from i18n metadata or JA/ZH/EN curated aliases."""
    return resolve_tag_translations(raw_name, i18n)["en"]


def get_localized_tag_name(tag: Any, priority_list: Optional[List[str]] = None) -> str:
    """Extract tag name according to language priority list (e.g. ['ja-jp', 'en-us', 'zh-cn'])."""
    if isinstance(tag, str):
        return tag
    if not isinstance(tag, dict):
        return str(tag)

    if not priority_list:
        priority_list = ["ja-jp", "en-us", "zh-cn"]

    i18n = tag.get("i18n")
    raw_name = str(tag.get("name") or "")
    en_resolved: Optional[str] = None
    if isinstance(i18n, dict):
        for lang in priority_list:
            lang_clean = str(lang).lower().strip()
            for key, val in i18n.items():
                key_clean = str(key).lower().strip()
                if key_clean == lang_clean or key_clean.startswith(lang_clean) or lang_clean.startswith(key_clean):
                    if isinstance(val, dict) and val.get("name"):
                        return str(val["name"])
            if lang_clean.startswith("en"):
                if en_resolved is None:
                    en_resolved = resolve_tag_english(raw_name, i18n)
                if en_resolved:
                    return en_resolved

    if en_resolved is None and any(str(lang).lower().strip().startswith("en") for lang in priority_list):
        en_resolved = resolve_tag_english(raw_name, i18n if isinstance(i18n, dict) else None)
    if en_resolved:
        return en_resolved

    return raw_name or "Unknown"


def format_localized_tag_pair(tag: Any, priority_list: Optional[List[str]] = None) -> Dict[str, str]:
    """Return canonical query name alongside resolved multi-locale display labels."""
    if isinstance(tag, dict):
        raw_name = str(tag.get("name") or "").strip()
        i18n = tag.get("i18n") if isinstance(tag.get("i18n"), dict) else None
        resolved = resolve_tag_translations(raw_name, i18n)
        label = get_localized_tag_name(tag, priority_list)
        canonical_name = raw_name or label
        return {
            "name": canonical_name,
            "en": resolved["en"],
            "ja": resolved["ja"],
            "zh_cn": resolved["zh_cn"],
            "zh_tw": resolved["zh_tw"],
            "label": resolved["en"] or label or canonical_name,
        }
    text = str(tag or "").strip()
    resolved = resolve_tag_translations(text)
    return {
        "name": text,
        "en": resolved["en"],
        "ja": resolved["ja"],
        "zh_cn": resolved["zh_cn"],
        "zh_tw": resolved["zh_tw"],
        "label": resolved["en"] or text,
    }

def get_circle_name(meta_raw: dict) -> str:
    circle = meta_raw.get('circle')
    if isinstance(circle, dict) and circle.get('name'):
        return circle['name']
    return meta_raw.get('name') or 'Unknown'

TKINTER_AVAILABLE = False
try:
    import tkinter as tk  # noqa: F401
    from tkinter import filedialog, Tk  # noqa: F401
    TKINTER_AVAILABLE = True
except ImportError:
    TKINTER_AVAILABLE = False

HOSTNAME_MIRRORS = [
    "https://api.asmr-200.com",
    "https://api.asmr.one",
    "https://api.asmr-100.com",
    "https://api.asmr-300.com"
]

USER_AGENTS = [
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
]

def init_logging() -> None:
    """Configure application logging with RotatingFileHandler safely."""
    try:
        log_handler = RotatingFileHandler(
            LOG_FILE, maxBytes=5 * 1024 * 1024, backupCount=3, encoding='utf-8'
        )
        log_formatter = logging.Formatter(
            fmt='%(asctime)s | %(levelname)s | [%(name)s] %(message)s', 
            datefmt='%H:%M:%S'
        )
        log_handler.setFormatter(log_formatter)

        root_logger = logging.getLogger()
        root_logger.setLevel(logging.INFO)
        for h in root_logger.handlers[:]:
            root_logger.removeHandler(h)
        root_logger.addHandler(log_handler)
    except Exception:
        pass

init_logging()

# Create console with theme
theme = Theme({
    "info": "cyan",
    "warning": "yellow",
    "error": "bold red",
    "success": "bold green",
    "dim": "dim white",
    "hack": "bright_green",
    "matrix": "bright_green",
    "glitch": "bright_magenta",
    "cyber": "bright_cyan",
    "neon": "bright_yellow",
    "gold": "rgb(255,215,0)"
})
console = Console(theme=theme)
