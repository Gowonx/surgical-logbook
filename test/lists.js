// Procedure lists agreed on 23 Dec 2026.
// "M" = major, "m" = minor (a preset the user can change).
// need = cases required, from Tanzania's Internship Regulations 2018 (GN 703).
// from = lowest role level that counts towards the requirement.
const P = (s) => s.trim().split('\n').map((l) => {
  const [name, size, need, from] = l.trim().split('|');
  return { name, size: size === 'M' ? 'Major' : 'Minor', need: need ? +need : 0, ...(from ? { from: +from } : {}) };
});

window.LISTS = {
  intern: {
    label: 'Internship',
    groups: [
      { name: 'Orthopaedics and trauma', from: 3, items: P(`Surgical toilet and debridement|m|10
        Splinting of lower limb fracture|m|10
        Splinting of upper limb fracture|m|10
        Plaster of Paris, upper limb|m|10
        Plaster of Paris, lower limb|m|10`) },
      { name: 'As an assistant', from: 2, items: P(`Internal fixation of fracture|M|5
        Any paediatric surgical procedure|M|5
        Prostatectomy|M|5
        Thoracotomy|M|5`) },
      { name: 'General surgery', from: 3, items: P(`Surgical toilet|m|20
        Suturing of wound|m|20
        Incision and drainage of abscess|m|20
        Removal of stitches|m|20
        Male urethral catheterisation|m|20
        Suprapubic catheterisation|m|10
        Cut down for venous access|m|10
        Insertion of chest tube|m|5
        Appendicectomy|M|5
        Repair of inguinal hernia|M|5
        Incision biopsy|m|5
        Excision of lump|m|5
        Proctoscopy|m|5
        Haemorrhoidectomy|M|5
        Hydrocelectomy|M|5
        Exploratory laparotomy|M|2
        Assist in gut anastomosis|M|2
        Colostomy fashioning|M|2
        Closure of colostomy|M|2`).map((p) => (p.name.startsWith('Assist') ? { ...p, from: 2 } : p)) },
      { name: 'Neurosurgery', from: 1, items: P(`Burr holes for intracranial haematoma|M
        Craniotomy for intracranial haematoma|M`) },
      // The log book pages of GN 703 for the other three rotations, read on 28 Dec 2026.
      // It prints 20 for assisting in laparoscopic surgery and vaginal hysterectomy. Doc set both to 5 on 28 Dec 2026.
      { name: 'Internal medicine', from: 3, items: P(`Arterial blood gas sampling|m|10
        Lumbar puncture|m|10
        Pleural tap|m|5
        Ascitic tap|m|5
        Joint aspiration|m|5
        Lymph node biopsy|m|5
        Diabetic foot debridement|m|5
        ECG recording and interpretation|m|10
        Central venous catheter insertion|m|5|1
        Dialysis catheter insertion|m|5|1
        Bone marrow aspirate or trephine|m|2|1`) },
      { name: 'Paediatrics and child health', from: 3, items: P(`Lumbar puncture|m|10
        Intravenous or intraosseous infusion|m|10
        Blood transfusion|m|10
        Ascitic tap|m|5
        Pleural tap|m|5
        Venepuncture|m|20
        Paediatric resuscitation|m|10
        ECG recording and interpretation|m|5
        Bone marrow aspirate or trephine|m|1
        Fine needle aspiration|m|1`) },
      { name: 'Obstetrics and gynaecology', from: 3, items: P(`Normal delivery|m|20
        Episiotomy or perineal tear repair|m|10
        Caesarean section|M|5
        Vacuum delivery|m|2
        Cervical cerclage|m|3
        Examination under anaesthesia, antepartum haemorrhage|m|2
        Examination under anaesthesia, postpartum haemorrhage|m|3
        Pap smear|m|5
        Dilatation and curettage|m|5
        Manual vacuum aspiration|m|5
        Marsupialisation of Bartholin abscess|m|5
        Laparotomy for ectopic pregnancy|M|2
        Drainage of pelvic abscess|M|2
        Ovarian cystectomy|M|2
        Tubal surgery|M|5|2
        Exploratory laparotomy, gynaecology|M|5|2
        Laparoscopic surgery|M|5|2
        Total abdominal hysterectomy|M|5|2
        Vaginal hysterectomy|M|5|2
        Myomectomy|M|10|2`) },
    ],
  },
  ortho: {
    label: 'Orthopaedics',
    groups: [
      { name: 'Trauma', items: P(`Wound debridement and closure|m
        Skin traction|m
        Skeletal traction|m
        Cast application|m
        Dislocation reduction, closed|m
        Dislocation reduction, open|M
        External fixation|M
        Open reduction and internal fixation|M
        Fasciotomy|M
        Tendon repair|M
        Skin graft or flap|M`) },
      { name: 'Minor operations', items: P(`Excision biopsy|m
        Tumour biopsy|m
        Carpal tunnel release|m
        Trigger finger release|m
        De Quervain release|m
        Arthrotomy|m
        Soft tissue injection|m`) },
      { name: 'Major operations', items: P(`Amputation|M
        Bone grafting|M
        Sequestrectomy|M
        Synovectomy|M
        Meniscectomy|M
        Muscle and tendon transfer|M
        Nerve transposition and repair|M`) },
      { name: 'Joint surgery', items: P(`Excision arthroplasty|M
        Hemiarthroplasty|M
        Total hip replacement|M
        Arthroscopy|M
        Adult osteotomy|M
        Arthrodesis|M
        Surgery for recurrent shoulder dislocation|M
        ACL repair|M`) },
      { name: 'Spine', items: P(`Discectomy|M
        Spinal decompression|M
        Scoliosis surgery or spinal fusion|M
        Costotransversectomy|M`) },
      { name: 'Paediatric', items: P(`Corrective osteotomy|M
        Clubfoot correction|M
        Correction of other limb deformity|M
        Pinning for slipped capital femoral epiphysis|M
        Limb lengthening|M`) },
    ],
  },
  neuro: {
    label: 'Neurosurgery',
    groups: [
      { name: 'Head trauma', items: P(`Burr holes for chronic subdural haematoma|M
        Removal of intracranial haematoma|M
        Depressed skull fracture, simple|M
        Depressed skull fracture, compound|M
        ICP catheter insertion|m`) },
      { name: 'Hydrocephalus and CSF', items: P(`Ventricular tap|m
        CSF shunt insertion|M
        Endoscopic third ventriculostomy|M
        Other neuroendoscopic treatment|M`) },
      { name: 'Tumour', items: P(`Craniotomy for tumour, supratentorial|M
        Craniotomy for tumour, posterior fossa|M
        Stereotactic biopsy|M
        Transsphenoidal pituitary surgery|M`) },
      { name: 'Spine', items: P(`Anterior cervical discectomy and fusion|M
        Cervical discectomy, posterior|M
        Lumbar discectomy|M
        Spinal stabilisation, internal|M
        Spinal stabilisation, external|m
        Removal of spinal tumour|M`) },
      { name: 'Paediatric and congenital', items: P(`Myelomeningocele repair|M
        Encephalocele repair|M
        Craniosynostosis repair|M
        Tethered cord and other occult dysraphism|M`) },
      { name: 'Vascular', items: P(`Aneurysm repair|M
        Arteriovenous malformation removal, brain|M
        Arteriovenous malformation removal, spine|M
        Carotid endarterectomy|M`) },
      { name: 'Peripheral nerve', items: P(`Carpal tunnel decompression|m
        Ulnar nerve transposition|M
        Primary nerve suture|M
        Brachial plexus surgery|M`) },
      { name: 'Functional', items: P(`Epilepsy surgery|M
        Surgery for pain|M
        Surgery for spasticity|M
        Deep brain stimulation or stereotactic surgery|M`) },
      { name: 'General', items: P(`Tracheostomy|m`) },
    ],
  },
};

window.ROLES = [
  ['Observed', 'Observed'],
  ['Assisted', 'Assisted'],
  ['Direct supervision', 'Carried out under direct supervision'],
  ['Indirect supervision', 'Carried out under indirect supervision'],
  ['Independent', 'Performed independently'],
];
window.AGES = ['Under 1', '1–4', '5–17', '18–39', '40–64', '65 and over'];
window.SETTINGS = ['EMD', 'Outpatient clinic', 'Ward', 'Theatre'];
window.LEVELS = { student: 'Medical student', intern: 'Intern', registrar: 'Registrar or general practitioner', resident: 'Resident', fellow: 'Fellow', specialist: 'Specialist' };
window.FIELDED = ['resident', 'fellow', 'specialist']; // these cadres have a specialty of their own, whatever firm they are in
// Hospitals people can pick from. Anyone can also type one that is missing.
// Sources, 28 Dec 2026: the Medical Council of Tanganyika's accredited internship centres, the Ministry of Health
// facility registry (regional referral hospitals), and Wikipedia's list for district and mission hospitals.
// After "|": other names people may type.
window.HOSPITALS = Object.entries({
  'National and zonal': `Muhimbili Orthopaedic Institute (MOI)|Dar es Salaam
    Muhimbili National Hospital|MNH Dar es Salaam
    Muhimbili National Hospital, Mloganzila|MNH Dar es Salaam
    Jakaya Kikwete Cardiac Institute (JKCI)|Dar es Salaam heart
    Ocean Road Cancer Institute (ORCI)|Dar es Salaam
    Benjamin Mkapa Hospital|BMH Dodoma
    Bugando Medical Centre|BMC Mwanza
    Kilimanjaro Christian Medical Centre (KCMC)|Moshi
    Mbeya Zonal Referral Hospital|MZRH
    Chato Zonal Referral Hospital|Geita
    Southern Zone Referral Hospital|Mtwara
    Mirembe National Mental Health Hospital|Dodoma
    Kibong'oto Infectious Diseases Hospital|Kilimanjaro Siha
    Mnazi Mmoja Hospital|Zanzibar`,
  Arusha: `Mount Meru Regional Referral Hospital|Mt. Meru
    Arusha Lutheran Medical Centre|ALMC
    Selian Lutheran Hospital
    Karatu Lutheran Hospital
    Meru District Hospital
    Monduli District Hospital
    St. Elizabeth Hospital
    Wasso Hospital|Ngorongoro Loliondo`,
  'Dar es Salaam': `Aga Khan Hospital, Dar es Salaam
    Amana Regional Referral Hospital|Ilala
    Cardinal Rugambwa Hospital
    CCBRT Hospital
    Hindu Mandal Hospital
    Kairuki Hospital|HKMU
    Lugalo General Military Hospital
    Mwananyamala Regional Referral Hospital|Kinondoni
    Rabininsia Memorial Hospital
    Regency Medical Centre
    Saifee Hospital
    Temeke Regional Referral Hospital
    TMJ Hospital`,
  Dodoma: `Dodoma Regional Referral Hospital
    Chamwino District Hospital
    Chemba District Hospital
    Kondoa District Hospital
    Kongwa District Hospital
    Mpwapwa District Hospital`,
  Geita: 'Geita Regional Referral Hospital',
  Iringa: `Iringa Regional Referral Hospital
    Tosamaganga Hospital`,
  Kagera: `Bukoba Regional Referral Hospital
    Biharamulo Designated District Hospital
    Nyakahanga Hospital|Karagwe`,
  Katavi: 'Katavi Regional Referral Hospital|Mpanda',
  Kigoma: `Maweni Regional Referral Hospital
    Kabanga Mission Hospital|Kasulu`,
  Kilimanjaro: `Mawenzi Regional Referral Hospital|Moshi
    Huruma Hospital|Rombo
    Kibosho Hospital
    Kilema Hospital
    Machame Hospital
    Marangu Hospital
    St. Joseph Hospital, Moshi`,
  Lindi: `Sokoine Regional Referral Hospital
    St. Walburg's Hospital, Nyangao`,
  Manyara: `Manyara Regional Referral Hospital|Babati
    Dareda Hospital
    Haydom Lutheran Hospital
    Mbulu District Hospital`,
  Mara: 'Mwalimu Nyerere Memorial Regional Referral Hospital|Musoma',
  Mbeya: 'Mbeya Regional Referral Hospital',
  Morogoro: `Morogoro Regional Referral Hospital
    Berega Mission Hospital
    Lugala Hospital|Malinyi
    St. Francis Referral Hospital, Ifakara
    St. Kizito Hospital|Mikumi`,
  Mtwara: `Ligula Regional Referral Hospital
    St. Benedict Ndanda Referral Hospital|Masasi`,
  Mwanza: `Sekou Toure Regional Referral Hospital
    Aga Khan Hospital, Mwanza
    Kamanga Hospital
    Magu District Hospital
    Misungwi District Hospital
    Ngudu Hospital|Kwimba
    Sengerema Designated District Hospital
    Ukerewe District Hospital|Nansio`,
  Njombe: `Njombe Regional Referral Hospital
    Consolata Hospital, Ikonda|Makete
    Ilembula Lutheran Hospital`,
  Pwani: `Tumbi Regional Referral Hospital|Kibaha
    Bagamoyo District Hospital
    Kisarawe District Hospital
    Mkuranga District Hospital
    Utete Hospital|Rufiji`,
  Rukwa: `Sumbawanga Regional Referral Hospital
    Namanyere Hospital|Nkasi`,
  Ruvuma: `Songea Regional Referral Hospital|Ruvuma
    Litembo Diocesan Hospital|Mbinga
    St. Joseph Mission Hospital, Peramiho`,
  Shinyanga: 'Shinyanga Regional Referral Hospital',
  Simiyu: `Simiyu Regional Referral Hospital|Bariadi
    Mkula Hospital|Busega`,
  Singida: `Singida Regional Referral Hospital
    Kilimatinde Hospital|Manyoni
    St. Gaspar Referral Hospital, Itigi|Gasper`,
  Songwe: `Songwe Regional Referral Hospital|Vwawa
    Mbozi Mission Hospital
    Tunduma Hospital`,
  Tabora: `Kitete Regional Referral Hospital
    Ndala Hospital|Nzega
    Nkinga Referral Hospital|Igunga`,
  Tanga: `Bombo Regional Referral Hospital
    Magunga District Hospital|Korogwe
    Pangani District Hospital`,
  Zanzibar: `Al Rahma Hospital
    Tasakhtaa Global Hospital`,
}).flatMap(([place, list]) => list.split('\n').map((l) => { const [name, also = ''] = l.trim().split('|'); return { name, place, also }; }));
// What this logbook is kept on, for sentences such as "Your entries stay on this phone". An iPad says that it is a Mac, but it has a touch screen.
window.DEVICE = Math.min(screen.width, screen.height) < 600 ? 'phone' : /iPhone|iPad|Android/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? 'tablet' : 'computer';
