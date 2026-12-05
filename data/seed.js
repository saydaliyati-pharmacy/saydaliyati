/* ============================================================
   بيانات تجريبية (Demo seed) — صيدليتي v0
   ------------------------------------------------------------
   كل الأصناف هنا أمثلة من السوق المصري (اسم عربي/إنجليزي، مادة فعالة،
   شركة، شكل دوائي) لتشغيل البرنامج فوراً.
   الأسعار كلها أسعار تجريبية وليست أسعار السوق الرسمية — عدّلها من
   شاشة «الأصناف» أو استورد قائمتك من «النسخ الاحتياطي».
   الأرقام الباركود داخلية (GS1 restricted 2xxxxxxxxxxx) وتُولَّد آلياً،
   فمش هتتعارض مع باركود المصنع.
   ============================================================ */
(function () {
  // [اسم عربي, اسم إنجليزي, مادة فعالة, الشركة, الشكل الدوائي, وحدات البيع في العلبة, سعر العلبة (تجريبي), يستلزم روشتة (1/0), التصنيف]
  var RAW = [
    // ---------- مسكنات وخوافض حرارة ----------
    ["بنادول 500 مجم أقراص", "Panadol 500mg Tablets", "Paracetamol 500mg", "GSK", "أقراص", 2, 45, 0, "مسكنات وخوافض حرارة"],
    ["بنادول إكسترا أقراص", "Panadol Extra Tablets", "Paracetamol + Caffeine", "GSK", "أقراص", 2, 60, 0, "مسكنات وخوافض حرارة"],
    ["بنادول شراب للأطفال 100 مل", "Panadol Syrup 100ml", "Paracetamol 120mg/5ml", "GSK", "شراب", 1, 42, 0, "مسكنات وخوافض حرارة"],
    ["كاتافلام 50 مجم أقراص", "Cataflam 50mg Tablets", "Diclofenac Potassium 50mg", "Novartis", "أقراص", 2, 70, 1, "مسكنات وخوافض حرارة"],
    ["فولتارين 50 مجم أقراص", "Voltaren 50mg Tablets", "Diclofenac Sodium 50mg", "Novartis", "أقراص", 3, 85, 1, "مسكنات وخوافض حرارة"],
    ["فولتارين إيمولجيل 1%", "Voltaren Emulgel 1%", "Diclofenac Diethylamine 1%", "Novartis", "جل", 1, 130, 0, "مسكنات وخوافض حرارة"],
    ["بروفين 400 مجم أقراص", "Brufen 400mg Tablets", "Ibuprofen 400mg", "Abbott", "أقراص", 2, 55, 1, "مسكنات وخوافض حرارة"],
    ["بروفين شراب للأطفال 100 مل", "Brufen Syrup 100ml", "Ibuprofen 100mg/5ml", "Abbott", "شراب", 1, 58, 0, "مسكنات وخوافض حرارة"],
    ["أسبرين بروتكت 100 مجم", "Aspirin Protect 100mg", "Acetylsalicylic Acid 100mg", "Bayer", "أقراص", 3, 75, 0, "مسكنات وخوافض حرارة"],
    ["بارامول 500 مجم أقراص", "Paramol 500mg Tablets", "Paracetamol 500mg", "EIPICO", "أقراص", 2, 22, 0, "مسكنات وخوافض حرارة"],
    ["سيتامول أقراص 500 مجم", "Cetamol 500mg Tablets", "Paracetamol 500mg", "Alexandria Co.", "أقراص", 2, 20, 0, "مسكنات وخوافض حرارة"],
    ["ديكلوفيناك 50 مجم أقراص", "Diclofenac 50mg Tablets", "Diclofenac Sodium 50mg", "EIPICO", "أقراص", 3, 30, 1, "مسكنات وخوافض حرارة"],
    ["موبيك 15 مجم أقراص", "Mobic 15mg Tablets", "Meloxicam 15mg", "Boehringer Ingelheim", "أقراص", 2, 95, 1, "مسكنات وخوافض حرارة"],
    ["لورنوكسيكام 8 مجم أقراص", "Lornoxicam 8mg Tablets", "Lornoxicam 8mg", "EIPICO", "أقراص", 2, 65, 1, "مسكنات وخوافض حرارة"],

    // ---------- مضادات حيوية ----------
    ["أوجمنتين 1 جم أقراص", "Augmentin 1g Tablets", "Amoxicillin + Clavulanic Acid", "GSK", "أقراص", 2, 210, 1, "مضادات حيوية"],
    ["أوجمنتين 625 مجم أقراص", "Augmentin 625mg Tablets", "Amoxicillin + Clavulanic Acid", "GSK", "أقراص", 2, 165, 1, "مضادات حيوية"],
    ["أوجمنتين 457 شراب 70 مل", "Augmentin 457 Syrup 70ml", "Amoxicillin + Clavulanic Acid", "GSK", "شراب", 1, 145, 1, "مضادات حيوية"],
    ["هاي بيوتك 1 جم أقراص", "Hi-Potency 1g Tablets", "Amoxicillin + Clavulanic Acid", "Medical Union", "أقراص", 2, 150, 1, "مضادات حيوية"],
    ["زيثروماكس 500 مجم أقراص", "Zithromax 500mg Tablets", "Azithromycin 500mg", "Pfizer", "أقراص", 1, 175, 1, "مضادات حيوية"],
    ["أزيثرومايسين 500 مجم أقراص", "Azithromycin 500mg Tablets", "Azithromycin 500mg", "EIPICO", "أقراص", 1, 95, 1, "مضادات حيوية"],
    ["تافانيك 500 مجم أقراص", "Tavanic 500mg Tablets", "Levofloxacin 500mg", "Sanofi", "أقراص", 1, 230, 1, "مضادات حيوية"],
    ["سيبروفلوكساسين 500 مجم أقراص", "Ciprofloxacin 500mg Tablets", "Ciprofloxacin 500mg", "Amoun", "أقراص", 2, 70, 1, "مضادات حيوية"],
    ["فلاجيل 250 مجم أقراص", "Flagyl 250mg Tablets", "Metronidazole 250mg", "Sanofi", "أقراص", 2, 40, 1, "مضادات حيوية"],
    ["فلاجيل 500 مجم أقراص", "Flagyl 500mg Tablets", "Metronidazole 500mg", "Sanofi", "أقراص", 2, 60, 1, "مضادات حيوية"],
    ["فيبراميسين 100 مجم كبسولات", "Vibramycin 100mg Capsules", "Doxycycline 100mg", "Pfizer", "كبسولات", 2, 85, 1, "مضادات حيوية"],
    ["دوكسيسيكلين 100 مجم كبسولات", "Doxycycline 100mg Capsules", "Doxycycline 100mg", "Nile Co.", "كبسولات", 2, 45, 1, "مضادات حيوية"],
    ["كلاسيد 500 مجم أقراص", "Klacid 500mg Tablets", "Clarithromycin 500mg", "Abbott", "أقراص", 2, 195, 1, "مضادات حيوية"],
    ["سيفوتاكس 1 جم فيال", "Cefotax 1g Vial", "Cefotaxime 1g", "Sanofi", "فيال", 1, 120, 1, "مضادات حيوية"],
    ["يوروبين 500 مجم أقراص", "Urobactam 500mg Tablets", "Sultamicillin 500mg", "Minapharm", "أقراص", 2, 140, 1, "مضادات حيوية"],
    ["أوجمنتين 228 شراب 70 مل", "Augmentin 228 Syrup 70ml", "Amoxicillin + Clavulanic Acid", "GSK", "شراب", 1, 120, 1, "مضادات حيوية"],
    ["زينات 250 مجم أقراص", "Zinnat 250mg Tablets", "Cefuroxime 250mg", "GSK", "أقراص", 2, 190, 1, "مضادات حيوية"],

    // ---------- جهاز تنفسي وكحة ----------
    ["فنتولين 100 ميكروجرام بخاخ", "Ventolin Inhaler 100mcg", "Salbutamol", "GSK", "بخاخ", 1, 90, 1, "جهاز تنفسي وكحة"],
    ["سيريتايد 250/50 بخاخ", "Seretide 250/50 Inhaler", "Fluticasone + Salmeterol", "GSK", "بخاخ", 1, 380, 1, "جهاز تنفسي وكحة"],
    ["أوتريفين 0.05% بخاخ أنف", "Otrivin 0.05% Nasal Spray", "Xylometazoline", "GSK", "بخاخ أنف", 1, 55, 0, "جهاز تنفسي وكحة"],
    ["أوتريفين للأطفال 0.025%", "Otrivin Pediatric 0.025%", "Xylometazoline", "GSK", "بخاخ أنف", 1, 50, 0, "جهاز تنفسي وكحة"],
    ["كونجستال كبسولات", "Congestal Capsules", "Paracetamol + Pseudoephedrine + Chlorpheniramine", "Medical Union", "كبسولات", 2, 40, 0, "جهاز تنفسي وكحة"],
    ["فلوتاب أقراص", "Flutab Tablets", "Paracetamol + Pseudoephedrine + Chlorpheniramine", "Amoun", "أقراص", 2, 35, 0, "جهاز تنفسي وكحة"],
    ["برونشيكم شراب 100 مل", "Bronchicum Syrup 100ml", "Thyme Extract", "Sanofi", "شراب", 1, 95, 0, "جهاز تنفسي وكحة"],
    ["توسيفين شراب", "Tussifin Syrup", "Hedera Helix Extract", "Mash Premiere", "شراب", 1, 65, 0, "جهاز تنفسي وكحة"],
    ["أمبروكسول 30 مجم أقراص", "Ambroxol 30mg Tablets", "Ambroxol HCl 30mg", "EIPICO", "أقراص", 2, 30, 0, "جهاز تنفسي وكحة"],
    ["فيوسيدين شراب", "Fucidin Syrup", "Sodium Fusidate", "LEO", "شراب", 1, 130, 1, "جهاز تنفسي وكحة"],
    ["كلاريتين 10 مجم أقراص", "Claritin 10mg Tablets", "Loratadine 10mg", "Bayer", "أقراص", 2, 65, 0, "حساسية"],
    ["زيرتك 10 مجم أقراص", "Zyrtec 10mg Tablets", "Cetirizine 10mg", "UCB", "أقراص", 2, 60, 0, "حساسية"],
    ["تلفاست 180 مجم أقراص", "Telfast 180mg Tablets", "Fexofenadine 180mg", "Sanofi", "أقراص", 2, 120, 0, "حساسية"],
    ["تلفاست 60 مجم شراب", "Telfast 60mg Suspension", "Fexofenadine", "Sanofi", "شراب", 1, 95, 0, "حساسية"],
    ["أفيل شراب", "Avil Syrup", "Pheniramine", "Sanofi", "شراب", 1, 35, 0, "حساسية"],
    ["كلورفينيرامين 4 مجم أقراص", "Chlorpheniramine 4mg Tablets", "Chlorpheniramine Maleate", "EIPICO", "أقراص", 2, 12, 0, "حساسية"],

    // ---------- جهاز هضمي ----------
    ["لوسك 20 مجم كبسولات", "Losec 20mg Capsules", "Omeprazole 20mg", "AstraZeneca", "كبسولات", 2, 120, 1, "جهاز هضمي"],
    ["أوميبرازول 20 مجم كبسولات", "Omeprazole 20mg Capsules", "Omeprazole 20mg", "Amoun", "كبسولات", 2, 45, 1, "جهاز هضمي"],
    ["كونترولوك 40 مجم أقراص", "Controloc 40mg Tablets", "Pantoprazole 40mg", "Takeda", "أقراص", 2, 145, 1, "جهاز هضمي"],
    ["نيكسيوم 40 مجم أقراص", "Nexium 40mg Tablets", "Esomeprazole 40mg", "AstraZeneca", "أقراص", 2, 175, 1, "جهاز هضمي"],
    ["جاست ريج 10 مجم أقراص", "Gast-Reg 10mg Tablets", "Domperidone 10mg", "EIPICO", "أقراص", 2, 35, 1, "جهاز هضمي"],
    ["موتيليوم 10 مجم أقراص", "Motilium 10mg Tablets", "Domperidone 10mg", "Janssen", "أقراص", 2, 60, 1, "جهاز هضمي"],
    ["بريمبران 10 مجم أقراص", "Primperan 10mg Tablets", "Metoclopramide 10mg", "Sanofi", "أقراص", 2, 25, 1, "جهاز هضمي"],
    ["أنتينال 200 مجم كبسولات", "Antinal 200mg Capsules", "Nifuroxazide 200mg", "Amoun", "كبسولات", 2, 45, 0, "جهاز هضمي"],
    ["إيموديوم 2 مجم كبسولات", "Imodium 2mg Capsules", "Loperamide 2mg", "Janssen", "كبسولات", 2, 50, 0, "جهاز هضمي"],
    ["ميكوفلاك شراب", "Mucoflux Syrup", "Lactulose", "Minapharm", "شراب", 1, 55, 0, "جهاز هضمي"],
    ["دوفالاك شراب 200 مل", "Duphalac Syrup 200ml", "Lactulose", "Abbott", "شراب", 1, 130, 0, "جهاز هضمي"],
    ["بوسكوبان 10 مجم أقراص", "Buscopan 10mg Tablets", "Hyoscine Butylbromide", "Boehringer Ingelheim", "أقراص", 2, 55, 0, "جهاز هضمي"],
    ["كريون 25000 كبسولات", "Creon 25000 Capsules", "Pancreatin", "Abbott", "كبسولات", 1, 320, 1, "جهاز هضمي"],
    ["نيو ديجستين أقراص", "Neo Digestin Tablets", "Digestive Enzymes", "Rameda", "أقراص", 2, 30, 0, "جهاز هضمي"],
    ["هيموجيت شراب", "Hemojet Syrup", "Iron + Folic Acid", "Nerhadou", "شراب", 1, 70, 0, "فيتامينات ومكملات"],

    // ---------- قلب وضغط ----------
    ["كونكور 5 مجم أقراص", "Concor 5mg Tablets", "Bisoprolol 5mg", "Merck", "أقراص", 3, 95, 1, "قلب وضغط"],
    ["كونكور 10 مجم أقراص", "Concor 10mg Tablets", "Bisoprolol 10mg", "Merck", "أقراص", 3, 130, 1, "قلب وضغط"],
    ["نورفاسك 5 مجم أقراص", "Norvasc 5mg Tablets", "Amlodipine 5mg", "Pfizer", "أقراص", 3, 110, 1, "قلب وضغط"],
    ["أملوديبين 5 مجم أقراص", "Amlodipine 5mg Tablets", "Amlodipine 5mg", "EIPICO", "أقراص", 3, 40, 1, "قلب وضغط"],
    ["كوكوزار 50 مجم أقراص", "Cozaar 50mg Tablets", "Losartan 50mg", "MSD", "أقراص", 3, 135, 1, "قلب وضغط"],
    ["لوزارتان 50 مجم أقراص", "Losartan 50mg Tablets", "Losartan 50mg", "Amoun", "أقراص", 3, 55, 1, "قلب وضغط"],
    ["ديوفان 80 مجم أقراص", "Diovan 80mg Tablets", "Valsartan 80mg", "Novartis", "أقراص", 3, 150, 1, "قلب وضغط"],
    ["زستريل 10 مجم أقراص", "Zestril 10mg Tablets", "Lisinopril 10mg", "AstraZeneca", "أقراص", 3, 105, 1, "قلب وضغط"],
    ["كابوتن 25 مجم أقراص", "Capoten 25mg Tablets", "Captopril 25mg", "Bristol-Myers Squibb", "أقراص", 3, 75, 1, "قلب وضغط"],
    ["بلافيكس 75 مجم أقراص", "Plavix 75mg Tablets", "Clopidogrel 75mg", "Sanofi", "أقراص", 3, 210, 1, "قلب وضغط"],
    ["كريستور 10 مجم أقراص", "Crestor 10mg Tablets", "Rosuvastatin 10mg", "AstraZeneca", "أقراص", 3, 190, 1, "قلب وضغط"],
    ["ليبيتور 20 مجم أقراص", "Lipitor 20mg Tablets", "Atorvastatin 20mg", "Pfizer", "أقراص", 3, 175, 1, "قلب وضغط"],
    ["أتورفاستاتين 20 مجم أقراص", "Atorvastatin 20mg Tablets", "Atorvastatin 20mg", "EIPICO", "أقراص", 3, 70, 1, "قلب وضغط"],
    ["لازيكس 40 مجم أقراص", "Lasix 40mg Tablets", "Furosemide 40mg", "Sanofi", "أقراص", 2, 45, 1, "قلب وضغط"],
    ["ألاديكت 25 مجم أقراص", "Aldactone 25mg Tablets", "Spironolactone 25mg", "Pfizer", "أقراص", 2, 60, 1, "قلب وضغط"],
    ["أسبوسيد 75 مجم أقراص", "Aspocid 75mg Tablets", "Acetylsalicylic Acid 75mg", "EIPICO", "أقراص", 2, 15, 0, "قلب وضغط"],
    ["كونكور بلص أقراص", "Concor Plus Tablets", "Bisoprolol + Hydrochlorothiazide", "Merck", "أقراص", 3, 145, 1, "قلب وضغط"],

    // ---------- سكري ----------
    ["جلوكوفاج 500 مجم أقراص", "Glucophage 500mg Tablets", "Metformin 500mg", "Merck", "أقراص", 3, 65, 1, "سكري"],
    ["جلوكوفاج 850 مجم أقراص", "Glucophage 850mg Tablets", "Metformin 850mg", "Merck", "أقراص", 3, 85, 1, "سكري"],
    ["جلوكوفاج 1000 مجم أقراص", "Glucophage 1000mg Tablets", "Metformin 1000mg", "Merck", "أقراص", 3, 105, 1, "سكري"],
    ["ميتفورمين 500 مجم أقراص", "Metformin 500mg Tablets", "Metformin 500mg", "Amoun", "أقراص", 3, 30, 1, "سكري"],
    ["دياميكرون 60 مجم أقراص", "Diamicron 60mg Tablets", "Gliclazide 60mg", "Servier", "أقراص", 3, 120, 1, "سكري"],
    ["أماريل 2 مجم أقراص", "Amaryl 2mg Tablets", "Glimepiride 2mg", "Sanofi", "أقراص", 3, 95, 1, "سكري"],
    ["جانوفيا 100 مجم أقراص", "Januvia 100mg Tablets", "Sitagliptin 100mg", "MSD", "أقراص", 2, 480, 1, "سكري"],
    ["فورسيجا 10 مجم أقراص", "Forxiga 10mg Tablets", "Dapagliflozin 10mg", "AstraZeneca", "أقراص", 2, 450, 1, "سكري"],
    ["لانتوس سولوستار 100 وحدة/مل", "Lantus SoloStar 100IU/ml", "Insulin Glargine", "Sanofi", "أقلام", 1, 420, 1, "سكري"],
    ["ميكستارد 30 أقلام", "Mixtard 30 Penfill", "Insulin Human 30/70", "Novo Nordisk", "أقلام", 1, 260, 1, "سكري"],
    ["أكيو تشيك شرائط قياس", "Accu-Chek Strips", "Blood Glucose Strips", "Roche", "شرائط", 1, 380, 0, "سكري"],
    ["فري ستايل لايت شرائط", "FreeStyle Lite Strips", "Blood Glucose Strips", "Nerhadou", "شرائط", 1, 220, 0, "سكري"],

    // ---------- فيتامينات ومكملات ----------
    ["فيتامين د3 50000 وحدة كبسولات", "Vitamin D3 50000IU Capsules", "Cholecalciferol", "Nerhadou", "كبسولات", 2, 75, 0, "فيتامينات ومكملات"],
    ["فيتامين د3 1000 وحدة أقراص", "Vitamin D3 1000IU Tablets", "Cholecalciferol", "EVA Pharma", "أقراص", 2, 60, 0, "فيتامينات ومكملات"],
    ["أوسوفورتين كبسولات", "Ossofortin Capsules", "Calcium + Vitamin D3", "Sanofi", "كبسولات", 2, 130, 0, "فيتامينات ومكملات"],
    ["كال دي 500 مجم أقراص", "Cal-D 500mg Tablets", "Calcium Carbonate + Vitamin D3", "EVA Pharma", "أقراص", 2, 55, 0, "فيتامينات ومكملات"],
    ["فيروجلوبين كبسولات", "Feroglobin Capsules", "Iron + Folic Acid + B12", "Vitabiotics", "كبسولات", 2, 180, 0, "فيتامينات ومكملات"],
    ["فيروفيول 100 مجم أقراص", "Ferrofol 100mg Tablets", "Iron + Folic Acid", "Nerhadou", "أقراص", 2, 45, 0, "فيتامينات ومكملات"],
    ["فوليك أسيد 5 مجم أقراص", "Folic Acid 5mg Tablets", "Folic Acid 5mg", "EIPICO", "أقراص", 2, 20, 0, "فيتامينات ومكملات"],
    ["زنك 50 مجم كبسولات", "Zinc 50mg Capsules", "Zinc Gluconate", "Nerhadou", "كبسولات", 2, 50, 0, "فيتامينات ومكملات"],
    ["سنتروم أقراص", "Centrum Tablets", "Multivitamins + Minerals", "GSK", "أقراص", 2, 320, 0, "فيتامينات ومكملات"],
    ["نيوروبيون أمبولات", "Neurobion Ampoules", "Vitamin B Complex", "Merck", "أمبولات", 3, 95, 0, "فيتامينات ومكملات"],
    ["نيوروتون 800 مجم أقراص", "Neurontin 800mg Tablets", "Gabapentin 800mg", "Pfizer", "أقراص", 2, 210, 1, "أعصاب ونفسية"],
    ["أوميجا 3 كبسولات", "Omega 3 Capsules", "Fish Oil", "Nerhadou", "كبسولات", 1, 180, 0, "فيتامينات ومكملات"],
    ["بروبيوتيك كبسولات", "Probiotic Capsules", "Lactobacillus", "EVA Pharma", "كبسولات", 2, 110, 0, "فيتامينات ومكملات"],
    ["سيلينيوم أقراص", "Selenium Tablets", "Selenium", "Nerhadou", "أقراص", 2, 55, 0, "فيتامينات ومكملات"],
    ["فيتامين سي 500 مجم أقراص", "Vitamin C 500mg Tablets", "Ascorbic Acid", "EIPICO", "أقراص", 2, 35, 0, "فيتامينات ومكملات"],

    // ---------- أعصاب ونفسية ----------
    ["ليريكا 75 مجم كبسولات", "Lyrica 75mg Capsules", "Pregabalin 75mg", "Pfizer", "كبسولات", 2, 190, 1, "أعصاب ونفسية"],
    ["بروزاك 20 مجم كبسولات", "Prozac 20mg Capsules", "Fluoxetine 20mg", "Eli Lilly", "كبسولات", 2, 150, 1, "أعصاب ونفسية"],
    ["زولوفت 50 مجم أقراص", "Zoloft 50mg Tablets", "Sertraline 50mg", "Pfizer", "أقراص", 2, 180, 1, "أعصاب ونفسية"],
    ["سيبرالكس 10 مجم أقراص", "Cipralex 10mg Tablets", "Escitalopram 10mg", "Lundbeck", "أقراص", 2, 200, 1, "أعصاب ونفسية"],
    ["تيجريتول 200 مجم أقراص", "Tegretol 200mg Tablets", "Carbamazepine 200mg", "Novartis", "أقراص", 2, 95, 1, "أعصاب ونفسية"],
    ["ديباكين 500 مجم أقراص", "Depakine 500mg Tablets", "Sodium Valproate 500mg", "Sanofi", "أقراص", 2, 105, 1, "أعصاب ونفسية"],
    ["دوجماتيل 50 مجم كبسولات", "Dogmatil 50mg Capsules", "Sulpiride 50mg", "Sanofi", "كبسولات", 2, 85, 1, "أعصاب ونفسية"],
    ["أتيفان 1 مجم أقراص", "Ativan 1mg Tablets", "Lorazepam 1mg", "Pfizer", "أقراص", 2, 60, 1, "أعصاب ونفسية"],
    ["إندرال 10 مجم أقراص", "Inderal 10mg Tablets", "Propranolol 10mg", "AstraZeneca", "أقراص", 2, 40, 1, "أعصاب ونفسية"],

    // ---------- عظام ومفاصل ----------
    ["فولتارين 75 مجم أمبولات", "Voltaren 75mg Ampoules", "Diclofenac Sodium 75mg", "Novartis", "أمبولات", 3, 110, 1, "عظام ومفاصل"],
    ["ألفاكالم شراب", "Alfacal Syrup", "Alfacalcidol", "Minapharm", "شراب", 1, 90, 1, "عظام ومفاصل"],
    ["هيالورونيك أسيد حقن", "Hyaluronic Acid Injection", "Hyaluronic Acid", "Chemedica", "حقن", 1, 950, 1, "عظام ومفاصل"],
    ["فولتارين إيمولجيل 2%", "Voltaren Emulgel 2%", "Diclofenac Diethylamine 2%", "Novartis", "جل", 1, 180, 0, "عظام ومفاصل"],
    ["ريباريل جيل", "Reparil Gel", "Escin + Diethylamine Salicylate", "Mylan", "جل", 1, 120, 0, "عظام ومفاصل"],
    ["أولفين 100 مجم أقراص", "Olfen 100mg Tablets", "Diclofenac Sodium 100mg", "Mepha", "أقراص", 2, 95, 1, "عظام ومفاصل"],

    // ---------- جلدية ----------
    ["فيوسيدين كريم 15 جم", "Fucidin Cream 15g", "Fusidic Acid 2%", "LEO", "كريم", 1, 95, 0, "جلدية"],
    ["بيتادين محلول 120 مل", "Betadine Solution 120ml", "Povidone Iodine 10%", "Mundipharma", "محلول", 1, 85, 0, "جلدية"],
    ["ميبو كريم 30 جم", "Mebo Ointment 30g", "Herbal Extract", "Julphar", "مرهم", 1, 130, 0, "جلدية"],
    ["بيبانثين كريم", "Bepanthen Cream", "Dexpanthenol 5%", "Bayer", "كريم", 1, 110, 0, "جلدية"],
    ["كيتوكونازول كريم 2%", "Ketoconazole Cream 2%", "Ketoconazole 2%", "EIPICO", "كريم", 1, 40, 0, "جلدية"],
    ["كلوتريمازول كريم 1%", "Clotrimazole Cream 1%", "Clotrimazole 1%", "Amoun", "كريم", 1, 35, 0, "جلدية"],
    ["ديرموفيت كريم", "Dermovate Cream", "Clobetasol Propionate", "GSK", "كريم", 1, 75, 1, "جلدية"],
    ["هيدروكورتيزون كريم 1%", "Hydrocortisone Cream 1%", "Hydrocortisone 1%", "EIPICO", "كريم", 1, 25, 0, "جلدية"],
    ["أكني فري غسول", "Acne Free Lotion", "Salicylic Acid", "Nerhadou", "غسول", 1, 90, 0, "جلدية"],
    ["سودو كريم", "Sudocrem", "Zinc Oxide", "Forest Tosara", "كريم", 1, 150, 0, "جلدية"],
    ["كونتراتوبيكس جل", "Contractubex Gel", "Heparin + Allantoin + Onion Extract", "Merz", "جل", 1, 210, 0, "جلدية"],
    ["كلين اند كلير غسول", "Clean & Clear Face Wash", "Salicylic Acid", "Johnson & Johnson", "غسول", 1, 130, 0, "جلدية"],

    // ---------- عيون وأنف وأذن ----------
    ["توبريكس قطرة عين", "Tobrex Eye Drops", "Tobramycin 0.3%", "Novartis", "قطرة عين", 1, 85, 1, "عيون وأنف وأذن"],
    ["ريفرش تيرز قطرة", "Refresh Tears Drops", "Carboxymethylcellulose", "Allergan", "قطرة عين", 1, 70, 0, "عيون وأنف وأذن"],
    ["أوكيوفيت قطرة", "Ocuvite Drops", "Vitamin B + Antioxidants", "Bausch & Lomb", "قطرة عين", 1, 95, 0, "عيون وأنف وأذن"],
    ["كلورامفينيكول قطرة عين", "Chloramphenicol Eye Drops", "Chloramphenicol 0.5%", "EIPICO", "قطرة عين", 1, 18, 1, "عيون وأنف وأذن"],
    ["أوتوسيف قطرة أذن", "Otosafe Ear Drops", "Antipyrine + Benzocaine", "Amoun", "قطرة أذن", 1, 45, 0, "عيون وأنف وأذن"],
    ["سالينكس بخاخ أنف", "Salinex Nasal Spray", "Sodium Chloride 0.9%", "Nerhadou", "بخاخ أنف", 1, 40, 0, "عيون وأنف وأذن"],

    // ---------- نساء وتوليد ----------
    ["دوفاستون 10 مجم أقراص", "Duphaston 10mg Tablets", "Dydrogesterone 10mg", "Abbott", "أقراص", 2, 210, 1, "نساء وتوليد"],
    ["بروجيستيرون 200 مجم كبسولات", "Progesterone 200mg Capsules", "Micronized Progesterone", "Amoun", "كبسولات", 2, 130, 1, "نساء وتوليد"],
    ["كلوميفين 50 مجم أقراص", "Clomiphene 50mg Tablets", "Clomiphene Citrate 50mg", "EIPICO", "أقراص", 2, 45, 1, "نساء وتوليد"],
    ["فوليك أسيد 400 ميكروجرام", "Folic Acid 400mcg Tablets", "Folic Acid 400mcg", "Nerhadou", "أقراص", 2, 30, 0, "نساء وتوليد"],
    ["كالسيوم + فيتامين د للحوامل", "Pregnancy Calcium + D3", "Calcium + Vitamin D3", "EVA Pharma", "أقراص", 2, 85, 0, "نساء وتوليد"],
    ["سيرازيت 3 شرائط", "Cerazette 3 Strips", "Desogestrel 75mcg", "MSD", "أقراص", 3, 260, 1, "نساء وتوليد"],

    // ---------- أطفال ----------
    ["سيميلاك 1 حليب أطفال 400 جم", "Similac 1 Infant Formula 400g", "Infant Formula", "Abbott", "علبة", 1, 340, 0, "حليب أطفال"],
    ["نان 1 حليب أطفال 400 جم", "NAN 1 Infant Formula 400g", "Infant Formula", "Nestlé", "علبة", 1, 320, 0, "حليب أطفال"],
    ["بيبي لاك 1 حليب أطفال", "Baby Lac 1 Infant Formula", "Infant Formula", "Nestlé", "علبة", 1, 190, 0, "حليب أطفال"],
    ["سيميلاك 2 حليب أطفال 400 جم", "Similac 2 Follow-on 400g", "Follow-on Formula", "Abbott", "علبة", 1, 330, 0, "حليب أطفال"],
    ["أوجمنتين 156 شراب أطفال", "Augmentin 156 Pediatric Syrup", "Amoxicillin + Clavulanic Acid", "GSK", "شراب", 1, 105, 1, "أطفال"],
    ["زيرتك شراب للأطفال", "Zyrtec Pediatric Syrup", "Cetirizine", "UCB", "شراب", 1, 55, 0, "أطفال"],
    ["فيتامين د للأطفال نقط 10 مل", "Vitamin D Drops 10ml", "Cholecalciferol", "Nerhadou", "نقط", 1, 70, 0, "أطفال"],
    ["أدول شراب للأطفال", "Adol Syrup", "Paracetamol", "Julphar", "شراب", 1, 35, 0, "أطفال"],
    ["جافيسكون شراب للأطفال", "Gaviscon Infant", "Sodium Alginate", "Reckitt", "شراب", 1, 95, 0, "أطفال"],
    ["بيبي كريم 60 جم", "Baby Cream 60g", "Zinc Oxide", "EVA Pharma", "كريم", 1, 55, 0, "أطفال"],

    // ---------- مستلزمات طبية ----------
    ["كمامات طبية 50 قطعة", "Medical Masks 50pcs", "3-ply Surgical Mask", "Local", "علبة", 1, 60, 0, "مستلزمات طبية"],
    ["قفازات لاتكس 100 قطعة", "Latex Gloves 100pcs", "Latex Examination Gloves", "Local", "علبة", 1, 180, 0, "مستلزمات طبية"],
    ["سرنجة 5 مل", "Syringe 5ml", "Disposable Syringe", "Local", "قطعة", 20, 60, 0, "مستلزمات طبية"],
    ["شاش طبي 10 سم", "Gauze Roll 10cm", "Sterile Gauze", "Local", "لفة", 10, 70, 0, "مستلزمات طبية"],
    ["قطن طبي 100 جم", "Cotton Wool 100g", "Absorbent Cotton", "Local", "علبة", 1, 30, 0, "مستلزمات طبية"],
    ["كحول إيثيليك 70% 250 مل", "Ethyl Alcohol 70% 250ml", "Ethanol 70%", "Local", "زجاجة", 1, 45, 0, "مستلزمات طبية"],
    ["جهاز قياس ضغط رقمي", "Digital Blood Pressure Monitor", "Sphygmomanometer", "Omron", "جهاز", 1, 1450, 0, "مستلزمات طبية"],
    ["ترمومتر رقمي", "Digital Thermometer", "Thermometer", "Omron", "جهاز", 1, 220, 0, "مستلزمات طبية"],
    ["جهاز قياس سكر", "Blood Glucose Meter", "Glucometer", "Accu-Chek", "جهاز", 1, 850, 0, "مستلزمات طبية"],
    ["محلول ملح 500 مل", "Normal Saline 500ml", "Sodium Chloride 0.9%", "EIPICO", "زجاجة", 1, 35, 0, "مستلزمات طبية"],
    ["مطهر كلورهيكسيدين 500 مل", "Chlorhexidine Solution 500ml", "Chlorhexidine 4%", "EIPICO", "زجاجة", 1, 65, 0, "مستلزمات طبية"],
    ["لصق جروح 20 قطعة", "Adhesive Plasters 20pcs", "Bandage", "Local", "علبة", 1, 25, 0, "مستلزمات طبية"]
  ];

  function ean13(idx) {
    var base = "2" + String(100000000000 + idx).slice(1); // 2 + 12 digits
    var sum = 0;
    for (var i = 0; i < 12; i++) sum += parseInt(base[i], 10) * (i % 2 === 0 ? 1 : 3);
    var chk = (10 - (sum % 10)) % 10;
    return base + chk;
  }

  window.SEED_DRUGS = RAW.map(function (r, i) {
    return {
      id: "itm-" + String(i + 1).padStart(4, "0"),
      nameAr: r[0],
      nameEn: r[1],
      ingredient: r[2],
      company: r[3],
      form: r[4],
      unitsPerBox: r[5],
      price: r[6],          // سعر العلبة (تجريبي)
      rx: !!r[7],
      category: r[8],
      barcode: ean13(i + 1),
      minStock: 5            // حد إعادة الطلب (وحدات بيع)
    };
  });

  window.SEED_META = {
    note: "بيانات تجريبية: الأسماء والمادة الفعالة والشركة من السوق المصري. الأسعار تجريبية وليست رسمية.",
    count: window.SEED_DRUGS.length
  };
})();
