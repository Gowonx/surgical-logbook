// Procedures for each specialty, shown first to people working in it. Drafted 28 Dec 2026 for Doc to correct.
// Specialties follow MUHAS's postgraduate programmes, with a few common ones added. Procedures draw on COSECSA syllabuses,
// ACGME case-log categories and, for interns, GN 703. "*" marks a major operation (a preset the user can change).
// S(key, name, other names, kind, groups). Kind decides which general procedures come first: s = surgical, m = medical.
const S = (key, label, also, kind, groups) => {
  const items = (t) => t.split(',').map((x) => x.trim()).filter(Boolean).map((x) => ({ name: x.replace('*', ''), size: x.startsWith('*') ? 'Major' : 'Minor', need: 0 }));
  LISTS[key] = { label, also, kind, groups: LISTS[key]?.groups || Object.entries(groups).map(([name, t]) => ({ name, items: items(t) })) };
};
LISTS.ortho.label = 'Orthopaedics and trauma';

// Surgery
S('gensurg', 'General surgery', 'surgery, gensurg', 's', {
  'Abdominal wall and groin': '*Repair of inguinal hernia, *Repair of femoral hernia, *Repair of umbilical or incisional hernia, *Hydrocelectomy, *Orchidectomy, *Exploration of testicular torsion',
  'Abdomen': '*Appendicectomy, *Laparoscopic appendicectomy, *Exploratory laparotomy, *Repair of perforated peptic ulcer, *Small bowel resection and anastomosis, *Colectomy, *Colostomy fashioning, *Closure of colostomy, *Open cholecystectomy, *Laparoscopic cholecystectomy, *Splenectomy, *Gastrectomy, *Gastrojejunostomy, *Release of bowel obstruction',
  'Anorectal': '*Haemorrhoidectomy, Fistulotomy, Lateral sphincterotomy, Drainage of perianal abscess, Proctoscopy, Sigmoidoscopy, *Anterior resection or abdominoperineal resection',
  'Breast, thyroid and soft tissue': '*Mastectomy, Excision of breast lump, Core needle biopsy, *Thyroidectomy, Lymph node biopsy, Excision of lump, Incision biopsy',
  'Trauma and emergency': 'Insertion of chest tube, *Trauma laparotomy, *Amputation, *Tracheostomy, *Thoracotomy, Wound debridement, *Skin graft, Incision and drainage of abscess',
});
S('ortho', 'Orthopaedics and trauma', 'orthopaedics, orthopedics, orthopaedic surgery, orthopedic surgery, traumatology, trauma, bones', 's');
S('neuro', 'Neurosurgery', 'neurosurgical, brain surgery', 's');
S('paedsurg', 'Paediatric surgery', 'pediatric surgery', 's', {
  'Newborn': '*Repair of oesophageal atresia, *Repair of gastroschisis or omphalocele, *Repair of diaphragmatic hernia, *Repair of intestinal atresia, *Ladd procedure for malrotation',
  'Abdomen and bowel': '*Pyloromyotomy, *Reduction of intussusception, *Appendicectomy, *Pull-through for Hirschsprung disease, *Repair of anorectal malformation, *Colostomy fashioning, *Closure of colostomy, *Exploratory laparotomy, Rectal biopsy',
  'Groin and genital': '*Herniotomy, *Orchidopexy, Circumcision, *Hypospadias repair, *Repair of umbilical or incisional hernia',
  'Tumour and other': '*Nephrectomy for Wilms tumour, *Resection of neuroblastoma or teratoma, Excision of lump, Central venous catheter insertion, *Tracheostomy, Oesophageal dilatation, Removal of oesophageal foreign body',
});
S('urology', 'Urology', 'urological surgery', 's', {
  'Bedside': 'Male urethral catheterisation, Suprapubic catheterisation, Urethral dilatation, Prostate biopsy, Circumcision, Reduction of paraphimosis',
  'Endoscopic': 'Cystoscopy, Ureteric stent insertion, *Transurethral resection of prostate, *Transurethral resection of bladder tumour, *Optical urethrotomy, *Ureteroscopy and stone removal, *Percutaneous nephrolithotomy',
  'Kidney, ureter and bladder': '*Nephrectomy, *Pyeloplasty, *Open stone surgery, *Ureteric reimplantation, *Cystectomy and urinary diversion, *Repair of vesicovaginal fistula, *Kidney transplant, Nephrostomy',
  'Prostate, urethra and genital': '*Prostatectomy, *Radical prostatectomy, *Urethroplasty, *Hydrocelectomy, *Varicocelectomy, *Orchidectomy, *Exploration of testicular torsion, *Orchidopexy, *Hypospadias repair, Vasectomy',
});
S('plastic', 'Plastic and reconstructive surgery', 'plastic surgery, burns', 's', {
  'Burns': 'Burn dressing, *Burn debridement and grafting, Escharotomy, *Release of burn contracture',
  'Grafts and flaps': '*Skin graft, *Local flap, *Regional flap, *Free tissue transfer, *Tissue expansion',
  'Head, neck and breast': '*Cleft lip repair, *Cleft palate repair, *Repair of facial fracture, *Breast reconstruction, *Breast reduction, Repair of facial laceration, *Otoplasty',
  'Hand': '*Tendon repair, *Nerve repair, Carpal tunnel release, Trigger finger release, *Syndactyly release, *Hand fracture fixation',
  'Skin and soft tissue': 'Excision of skin lesion, Keloid excision, Keloid injection, Scar revision',
});
S('cardiothoracic', 'Cardiothoracic surgery', 'cardiac surgery, thoracic surgery, heart surgery', 's', {
  'Heart': '*Sternotomy, *Establishing cardiopulmonary bypass, *Coronary artery bypass grafting, *Mitral valve repair or replacement, *Aortic valve replacement, *Closure of atrial septal defect, *Closure of ventricular septal defect, *Ligation of patent ductus arteriosus, *Repair of tetralogy of Fallot, *Pericardial window or pericardiectomy',
  'Chest': 'Insertion of chest tube, *Thoracotomy, *Decortication, *Lobectomy, *Pneumonectomy, *Thoracoscopic surgery, *Repair of chest trauma, *Oesophagectomy, *Surgery for chest wall deformity',
  'Endoscopic': 'Bronchoscopy, Oesophagoscopy, *Mediastinoscopy',
});
S('vascular', 'Vascular surgery', '', 's', {
  'Dialysis access': '*Arteriovenous fistula, *Arteriovenous graft, Dialysis catheter insertion',
  'Arteries': '*Embolectomy, *Femoral or popliteal bypass, *Repair of vascular injury, *Aortic aneurysm repair, *Carotid endarterectomy, *Endarterectomy or patch repair, Angiography, *Angioplasty or stenting',
  'Veins and limb': '*Varicose vein surgery, Sclerotherapy, *Amputation, *Fasciotomy, Wound debridement',
});
S('surggastro', 'Surgical gastroenterology and hepatology', 'hepatobiliary surgery, gastrointestinal surgery, colorectal surgery', 's', {
  'Upper digestive tract': '*Gastrectomy, *Oesophagectomy, *Fundoplication, *Gastrojejunostomy, Upper GI endoscopy, Gastrostomy insertion',
  'Liver, bile ducts and pancreas': '*Laparoscopic cholecystectomy, *Open cholecystectomy, *Common bile duct exploration, *Biliary bypass, *Liver resection, *Pancreaticoduodenectomy, *Splenectomy',
  'Lower digestive tract': '*Colectomy, *Anterior resection or abdominoperineal resection, *Rectal prolapse repair, *Haemorrhoidectomy, Fistulotomy, Colonoscopy, *Colostomy fashioning, *Closure of colostomy',
});
S('ent', 'Ear, nose and throat', 'ent, orl, otorhinolaryngology, otolaryngology, rhinology', 's', {
  'Ear': 'Ear wax or foreign body removal, Myringotomy and grommet insertion, *Myringoplasty or tympanoplasty, *Mastoidectomy, *Stapes surgery, *Cochlear implantation, Audiometry',
  'Nose and sinuses': 'Nasal packing, Nasal cautery, Nasal foreign body removal, Reduction of nasal fracture, *Septoplasty, *Turbinate reduction, *Endoscopic sinus surgery, *Nasal polypectomy, *Maxillectomy',
  'Throat and airway': '*Tonsillectomy, *Adenoidectomy, Drainage of peritonsillar abscess, Flexible nasolaryngoscopy, Direct laryngoscopy, *Microlaryngoscopy, *Tracheostomy, Bronchoscopy, Oesophagoscopy, Removal of oesophageal foreign body, *Laryngectomy',
  'Neck': '*Thyroidectomy, *Neck dissection, *Parotidectomy, *Submandibular gland excision, *Thyroglossal cyst excision, *Branchial cyst excision, Lymph node biopsy',
});
S('eye', 'Ophthalmology', 'eye', 's', {
  'Clinic': 'Slit lamp examination, Tonometry, Refraction, Fundoscopy, Corneal foreign body removal, Subconjunctival injection, Intravitreal injection, Syringing and probing of tear duct',
  'Cataract and glaucoma': '*Small incision cataract surgery, *Phacoemulsification, *Paediatric cataract surgery, *Trabeculectomy, *Glaucoma drainage device, Laser iridotomy, Laser trabeculoplasty, YAG capsulotomy',
  'Cornea and surface': '*Pterygium excision, *Keratoplasty, Conjunctival lesion excision, *Repair of corneal or globe injury',
  'Lids and orbit': 'Chalazion excision, Repair of eyelid laceration, *Trichiasis surgery, *Ptosis repair, *Dacryocystorhinostomy, *Evisceration or enucleation',
  'Retina and squint': 'Retinal laser, *Vitrectomy, *Retinal detachment repair, *Squint surgery',
});
S('maxfac', 'Oral and maxillofacial surgery', 'omfs, maxillofacial, dental surgery', 's', {
  'Teeth and minor oral surgery': 'Tooth extraction, Surgical removal of impacted tooth, Apicectomy, Management of dry socket, Oral biopsy, Drainage of dental abscess, Dental local anaesthetic block',
  'Facial injury': 'Repair of facial laceration, Intermaxillary fixation, Splinting of teeth, *Fixation of mandible fracture, *Fixation of midface fracture, Reduction of jaw dislocation',
  'Tumour and reconstruction': '*Excision of jaw cyst, *Mandibulectomy, *Maxillectomy, *Parotidectomy, *Submandibular gland excision, *Neck dissection, *Jaw reconstruction',
  'Congenital and joint': '*Cleft lip repair, *Cleft palate repair, *Orthognathic surgery, *Temporomandibular joint surgery',
});
S('dental', 'Dentistry', 'restorative dentistry, orthodontics, paediatric dentistry, dental', 's', {
  'Restorative': 'Amalgam filling, Composite filling, Glass ionomer filling, Root canal treatment, Crown or bridge, Partial denture, Full denture',
  'Preventive and gum care': 'Scaling and polishing, Fluoride application, Fissure sealant, Oral hygiene instruction',
  'Children and orthodontics': 'Pulpotomy, Stainless steel crown, Space maintainer, Removable orthodontic appliance, Fixed orthodontic appliance',
  'Extractions': 'Tooth extraction, Surgical removal of impacted tooth, Dental local anaesthetic block, Drainage of dental abscess',
});
S('obgyn', 'Obstetrics and gynaecology', 'obgyn, obs and gynae, o and g, obstetrics, gynaecology, gynecology, maternity', 's', {
  'Labour and delivery': 'Normal delivery, Breech delivery, Twin delivery, Vacuum delivery, Induction of labour, Episiotomy or perineal tear repair, Repair of third or fourth degree tear, Repair of cervical tear, Manual removal of placenta, Neonatal resuscitation',
  'Obstetric operations': '*Caesarean section, *Caesarean hysterectomy, *B-Lynch suture, Uterine balloon tamponade, Cervical cerclage, Examination under anaesthesia',
  'Minor gynaecology': 'Pap smear, Manual vacuum aspiration, Dilatation and curettage, Marsupialisation of Bartholin abscess, IUCD insertion, Contraceptive implant insertion, Colposcopy, Cervical biopsy, Loop excision of cervix, Endometrial biopsy, Obstetric ultrasound, Pelvic ultrasound',
  'Major gynaecology': '*Total abdominal hysterectomy, *Vaginal hysterectomy, *Myomectomy, *Ovarian cystectomy, *Laparotomy for ectopic pregnancy, *Drainage of pelvic abscess, *Tubal ligation, *Tubal surgery, *Pelvic floor repair, *Laparoscopic surgery, *Hysteroscopy',
});
S('matfetal', 'Maternal and fetal medicine', 'fetal medicine, perinatology', 's', {
  'Scans': 'First trimester scan, Fetal anomaly scan, Fetal growth scan, Fetal Doppler, Fetal echocardiography, Cervical length scan',
  'Procedures': 'Amniocentesis, Chorionic villus sampling, External cephalic version, Cervical cerclage, Amnioreduction, *Fetal transfusion',
  'Delivery': '*Caesarean section, *Surgery for placenta accreta, Twin delivery, Breech delivery, Vacuum delivery',
});
S('urogynae', 'Urogynaecology', 'pelvic reconstructive surgery, fistula surgery', 's', {
  'Fistula and tears': '*Repair of vesicovaginal fistula, *Repair of rectovaginal fistula, *Ureteric reimplantation, *Repair of old perineal tear',
  'Prolapse and continence': '*Pelvic floor repair, *Vaginal hysterectomy, *Sacrocolpopexy, *Midurethral sling, Pessary fitting',
  'Investigations': 'Cystoscopy, Urodynamic study, Dye test for fistula, Examination under anaesthesia',
});

// Medicine
S('medicine', 'Internal medicine', 'medicine, general medicine', 'm', {
  'Taps and biopsies': 'Lumbar puncture, Pleural tap, Ascitic tap, Joint aspiration, Lymph node biopsy, Bone marrow aspirate or trephine, Pleural biopsy',
  'Lines and blood': 'Arterial blood gas sampling, Central venous catheter insertion, Dialysis catheter insertion, Venepuncture, Intravenous cannulation, Blood transfusion',
  'Heart and lungs': 'ECG recording and interpretation, Cardiopulmonary resuscitation, DC cardioversion, Pericardiocentesis, Insertion of chest tube, Non-invasive ventilation, Spirometry',
  'Other': 'Diabetic foot debridement, Nasogastric tube insertion, Bedside ultrasound, Upper GI endoscopy',
});
S('paeds', 'Paediatrics and child health', 'paediatrics, pediatrics, child health, children', 'm', {
  'Lines and blood': 'Venepuncture, Intravenous cannulation, Intraosseous access, Arterial blood gas sampling, Blood transfusion, Exchange transfusion, Umbilical catheterisation',
  'Taps and biopsies': 'Lumbar puncture, Pleural tap, Ascitic tap, Bone marrow aspirate or trephine, Fine needle aspiration, Suprapubic urine aspiration',
  'Breathing and resuscitation': 'Paediatric resuscitation, Neonatal resuscitation, Bag and mask ventilation, Endotracheal intubation, CPAP, Insertion of chest tube, Surfactant administration',
  'Other': 'Nasogastric tube insertion, ECG recording and interpretation, Urethral catheterisation, Phototherapy',
});
S('neonatal', 'Neonatology', 'newborn, nicu', 'm', {
  'Breathing and resuscitation': 'Neonatal resuscitation, Endotracheal intubation, CPAP, Mechanical ventilation, Surfactant administration, Insertion of chest tube',
  'Lines and blood': 'Umbilical catheterisation, Peripherally inserted central line, Arterial blood gas sampling, Exchange transfusion, Intravenous cannulation',
  'Other': 'Lumbar puncture, Cranial ultrasound, Therapeutic cooling, Phototherapy, Kangaroo mother care, Nasogastric tube insertion',
});
S('emergency', 'Emergency medicine', 'emd, emergency department, casualty, paediatric emergency medicine', 'm', {
  'Airway and breathing': 'Endotracheal intubation, Rapid sequence induction, Supraglottic airway, Bag and mask ventilation, Surgical cricothyroidotomy, Insertion of chest tube, Needle decompression of chest, Non-invasive ventilation',
  'Resuscitation and lines': 'Cardiopulmonary resuscitation, Defibrillation, DC cardioversion, Cardiac pacing, Pericardiocentesis, Central venous catheter insertion, Intraosseous access, Arterial line insertion',
  'Injury': 'Suturing of wound, Reduction of dislocation, Reduction of fracture, Splinting, Trauma team leading, Procedural sedation, Nerve block, Burn dressing',
  'Diagnostic': 'Bedside ultrasound (FAST), Lumbar puncture, ECG recording and interpretation, Arterial blood gas sampling, Joint aspiration',
  'Other': 'Incision and drainage of abscess, Foreign body removal, Nasal packing, Gastric lavage, Normal delivery',
});
S('anaesthesia', 'Anaesthesiology', 'anaesthesia, anesthesia, anaesthetics, anaesthesia and intensive care', 'm', {
  'General anaesthesia': 'General anaesthesia (adult), General anaesthesia (child), Rapid sequence induction, Total intravenous anaesthesia, Procedural sedation',
  'Airway': 'Bag and mask ventilation, Endotracheal intubation, Supraglottic airway, Videolaryngoscopy, Fibreoptic intubation, Double-lumen tube insertion, Surgical cricothyroidotomy',
  'Regional anaesthesia': 'Spinal anaesthesia, Epidural anaesthesia, Caudal block, Brachial plexus block, Femoral or sciatic block, Abdominal wall block, Peripheral nerve block',
  'Lines and monitoring': 'Central venous catheter insertion, Arterial line insertion, Intravenous cannulation, Transoesophageal echocardiography',
  'Pain': 'Labour epidural, Epidural steroid injection, Trigger point injection',
});
S('critical', 'Critical care medicine', 'intensive care, icu, cardiothoracic anaesthesia', 'm', {
  'Airway and ventilation': 'Endotracheal intubation, Mechanical ventilation, Non-invasive ventilation, Prone positioning, *Percutaneous tracheostomy, Bronchoscopy, Extubation',
  'Lines and circulation': 'Central venous catheter insertion, Arterial line insertion, Dialysis catheter insertion, Cardiopulmonary resuscitation, Defibrillation, Cardiac pacing',
  'Other': 'Renal replacement therapy, Bedside echocardiography, Bedside ultrasound, Insertion of chest tube, Pleural tap, Ascitic tap, Lumbar puncture',
});
S('cardiology', 'Cardiology', 'heart', 'm', {
  'Non-invasive': 'ECG recording and interpretation, Transthoracic echocardiography, Transoesophageal echocardiography, Exercise stress test, Holter monitoring, Ambulatory blood pressure monitoring',
  'Invasive': 'Coronary angiography, Percutaneous coronary intervention, Right heart catheterisation, Balloon mitral valvuloplasty, Device closure of heart defect, Pericardiocentesis',
  'Rhythm': 'DC cardioversion, Temporary pacing wire, Permanent pacemaker insertion, Defibrillator implantation, Electrophysiology study, Pacemaker check',
});
S('respiratory', 'Respiratory medicine', 'pulmonology, chest medicine, tuberculosis', 'm', {
  'Pleura': 'Pleural tap, Pleural biopsy, Insertion of chest tube, Pleurodesis, Medical thoracoscopy, Pleural ultrasound',
  'Airway': 'Bronchoscopy, Bronchoalveolar lavage, Endobronchial biopsy, Endobronchial ultrasound, Non-invasive ventilation',
  'Tests': 'Spirometry, Sleep study, Arterial blood gas sampling, Sputum induction, Tuberculin skin test',
});
S('gastro', 'Gastroenterology and hepatology', 'medical gastroenterology, hepatology, endoscopy', 'm', {
  'Upper endoscopy': 'Upper GI endoscopy, Variceal banding, Injection or clipping of bleeding ulcer, Oesophageal dilatation, Oesophageal stent, Gastrostomy insertion',
  'Lower endoscopy': 'Colonoscopy, Polypectomy, Sigmoidoscopy, Proctoscopy',
  'Liver and bile ducts': 'Ascitic tap, Liver biopsy, Liver elastography, ERCP, Endoscopic ultrasound, Abdominal ultrasound',
});
S('nephrology', 'Nephrology', 'kidney, renal, dialysis', 'm', {
  'Dialysis': 'Haemodialysis, Peritoneal dialysis, Plasma exchange, Renal replacement therapy',
  'Access': 'Dialysis catheter insertion, Tunnelled dialysis catheter, Peritoneal dialysis catheter insertion',
  'Tests': 'Kidney biopsy, Kidney ultrasound, Urine microscopy',
});
S('neurology', 'Neurology', 'brain, stroke', 'm', {
  'Tests': 'Lumbar puncture, EEG interpretation, Nerve conduction study, Electromyography, Fundoscopy, Carotid ultrasound',
  'Treatment': 'Thrombolysis for stroke, Botulinum toxin injection, Occipital nerve block, Plasma exchange',
});
S('endocrine', 'Endocrinology and diabetes', 'diabetes, endocrinology', 'm', {
  'Procedures': 'Fine needle aspiration, Thyroid ultrasound, Diabetic foot debridement, Continuous glucose monitoring, Insulin pump start, Dynamic hormone test, Ankle brachial pressure index',
});
S('haematology', 'Haematology and blood transfusion', 'hematology, blood, paediatric haematology-oncology', 'm', {
  'Diagnostic': 'Bone marrow aspirate or trephine, Blood film review, Lymph node biopsy, Coagulation study review',
  'Treatment': 'Blood transfusion, Exchange transfusion, Intrathecal chemotherapy, Chemotherapy administration, Venesection, Plasma exchange, Stem cell collection, Stem cell transplant',
  'Lines': 'Central venous catheter insertion, Peripherally inserted central line, Lumbar puncture',
});
S('infectious', 'Infectious diseases', 'tropical medicine, hiv', 'm', {
  'Procedures': 'Lumbar puncture, Pleural tap, Ascitic tap, Joint aspiration, Fine needle aspiration, Skin snip or slit skin smear, Splenic or bone marrow aspirate, Sputum induction, Incision and drainage of abscess',
});
S('rheumatology', 'Rheumatology', 'joints', 'm', {
  'Procedures': 'Joint aspiration, Joint injection, Soft tissue injection, Musculoskeletal ultrasound, Synovial fluid microscopy, Nailfold capillaroscopy, Biologic infusion',
});
S('dermatology', 'Dermatology', 'skin, dermatovenereology', 'm', {
  'Biopsies and tests': 'Skin punch biopsy, Shave biopsy, Skin scraping, Patch testing, Dermoscopy, Slit skin smear',
  'Treatment': 'Excision of skin lesion, Cryotherapy, Electrocautery, Curettage, Keloid injection, Phototherapy, Chemical peel, Laser treatment, Podophyllin application',
});
S('oncology', 'Clinical oncology', 'cancer, radiotherapy, radiation oncology', 'm', {
  'Radiotherapy': 'External beam radiotherapy planning, Target volume contouring, Palliative radiotherapy, Intracavitary brachytherapy, Interstitial brachytherapy, Radiotherapy simulation',
  'Systemic treatment': 'Chemotherapy administration, Intrathecal chemotherapy, Immunotherapy administration',
  'Procedures': 'Core needle biopsy, Fine needle aspiration, Bone marrow aspirate or trephine, Pleural tap, Ascitic tap, Peripherally inserted central line',
});
S('palliative', 'Palliative medicine', 'hospice, palliative care', 'm', {
  'Procedures': 'Syringe driver set-up, Subcutaneous infusion, Ascitic tap, Pleural tap, Nerve block, Dressing of malignant wound, Nasogastric tube insertion, Family meeting',
});
S('geriatrics', 'Geriatric medicine', 'elderly care, geriatrics', 'm', {
  'Assessments and procedures': 'Comprehensive geriatric assessment, Cognitive assessment, Falls assessment, Pressure sore debridement, Urethral catheterisation, Lumbar puncture, Joint injection',
});
S('psychiatry', 'Psychiatry', 'mental health', 'm', {
  'Assessments': 'Psychiatric assessment, Mental state examination, Risk assessment, Capacity assessment, Cognitive assessment',
  'Treatment': 'Electroconvulsive therapy, Cognitive behavioural therapy session, Motivational interviewing, Group therapy session, Family therapy session, Rapid tranquillisation, Long-acting injection',
});
S('family', 'Family medicine', 'general practice, gp, primary care', 'm', {
  'Minor surgery': 'Suturing of wound, Incision and drainage of abscess, Excision of lump, Circumcision, Joint injection, Skin punch biopsy, Foreign body removal, Splinting',
  'Women and children': 'Normal delivery, Pap smear, IUCD insertion, Contraceptive implant insertion, Obstetric ultrasound, Child immunisation',
  'General': 'ECG recording and interpretation, Spirometry, Ear wax or foreign body removal, Urethral catheterisation, Lumbar puncture',
});
S('rehab', 'Physical medicine and rehabilitation', 'rehabilitation, physiatry, sports medicine', 'm', {
  'Procedures': 'Joint injection, Botulinum toxin injection, Electromyography, Nerve conduction study, Prosthesis or orthosis prescription, Musculoskeletal ultrasound, Trigger point injection, Serial casting',
});

// Diagnostics and public health
S('radiology', 'Radiology', 'imaging, x-ray, diagnostic radiology, neuroradiology', 'm', {
  'Reporting': 'X-ray reporting, CT reporting, MRI reporting, Mammography reporting',
  'Ultrasound': 'Abdominal ultrasound, Obstetric ultrasound, Pelvic ultrasound, Doppler ultrasound, Breast ultrasound, Musculoskeletal ultrasound',
  'Contrast studies': 'Barium swallow or meal, Barium enema, Hysterosalpingogram, Urethrogram, Intravenous urogram',
  'Guided procedures': 'Ultrasound-guided biopsy, CT-guided biopsy, Fine needle aspiration, Drainage of collection, Breast biopsy',
});
S('interventional', 'Vascular and interventional radiology', 'interventional radiology', 's', {
  'Vascular': 'Angiography, *Embolisation, *Angioplasty or stenting, IVC filter insertion, Tunnelled dialysis catheter, Peripherally inserted central line, Implantable port insertion, *Thrombolysis or thrombectomy',
  'Non-vascular': 'Nephrostomy, Biliary drainage, Biliary stent, Drainage of collection, CT-guided biopsy, Ultrasound-guided biopsy, *Tumour ablation, *Vertebroplasty',
});
S('nuclear', 'Nuclear medicine', '', 'm', {
  'Procedures': 'Bone scan, Thyroid scan, Renal scan, Myocardial perfusion scan, PET-CT reporting, Radioiodine treatment, Sentinel node mapping',
});
S('pathology', 'Anatomical pathology', 'histopathology, cytology, forensic medicine', 'm', {
  'Laboratory': 'Gross specimen examination, Histology reporting, Cytology reporting, Frozen section, Immunohistochemistry reporting',
  'Procedures': 'Fine needle aspiration, Autopsy, Medico-legal autopsy',
});
S('microbiology', 'Clinical microbiology', 'laboratory medicine, clinical pathology, chemical pathology', 'm', {
  'Procedures': 'Gram stain and microscopy, Malaria microscopy, Culture reporting, Susceptibility test reporting, Molecular test reporting, Ziehl-Neelsen staining, Infection control round',
});
S('community', 'Community medicine and public health', 'public health, epidemiology, community health', 'm', {
  'Activities': 'Health education session, Immunisation outreach, Outbreak investigation, Household survey, School health visit, Screening campaign',
});

// Procedures any doctor may need, whatever the specialty. They follow the person's own list.
LISTS.general = { label: 'General procedures', also: '', kind: '', groups: [
  ['Wounds and minor surgery', 'Suturing of wound, Removal of stitches, Surgical toilet, Wound debridement, Wound dressing, Incision and drainage of abscess, Excision of lump, Incision biopsy, Fine needle aspiration, Foreign body removal, Local anaesthetic infiltration, Splinting, Plaster of Paris'],
  ['Everyday bedside procedures', 'Venepuncture, Intravenous cannulation, Arterial blood gas sampling, Blood transfusion, Male urethral catheterisation, Female urethral catheterisation, Nasogastric tube insertion, ECG recording and interpretation, Bedside ultrasound'],
  ['Taps and punctures', 'Lumbar puncture, Pleural tap, Ascitic tap, Joint aspiration'],
  ['Emergency and airway', 'Cardiopulmonary resuscitation, Bag and mask ventilation, Endotracheal intubation, Defibrillation, Insertion of chest tube, Central venous catheter insertion, Intraosseous access, Cut down for venous access, Suprapubic catheterisation'],
].map(([name, t]) => ({ name, items: t.split(', ').map((x) => ({ name: x, size: 'Minor', need: 0 })) })) };

// The order they are offered in, under these headings.
window.FIELDS = [['Surgery', 'gensurg ortho neuro paedsurg urology plastic cardiothoracic vascular surggastro ent eye maxfac dental obgyn matfetal urogynae'], ['Medicine', 'medicine paeds neonatal emergency anaesthesia critical cardiology respiratory gastro nephrology neurology endocrine haematology infectious rheumatology dermatology oncology palliative geriatrics psychiatry family rehab'], ['Diagnostics and public health', 'radiology interventional nuclear pathology microbiology community']]
  .flatMap(([place, keys]) => keys.split(' ').map((key) => ({ key, name: LISTS[key].label, place, also: LISTS[key].also })).sort((a, b) => a.name.localeCompare(b.name)));
// The rotations every intern and student goes through.
window.CORE = ['General surgery', 'Orthopaedics and trauma', 'Internal medicine', 'Psychiatry', 'Paediatrics and child health', 'Obstetrics and gynaecology'];

// Which specialty a firm belongs to, from whatever the person typed: "Neurosurgery", "ENT", "Trauma firm 2". '' when it is not clear.
const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
const FIELD_NAMES = window.FIELDS.flatMap((f) => [f.name, ...f.also.split(',')].map(plain).filter(Boolean).map((n) => [n, f.key])).sort((a, b) => b[0].length - a[0].length);
window.specOf = (text) => { const t = ` ${plain(text)} `; return (FIELD_NAMES.find(([n]) => t === ` ${n} `) || FIELD_NAMES.find(([n]) => t.includes(` ${n} `)) || ['', ''])[1]; };
// The tissue printed on the pages of a phone: files in tissue/, each for these specialties. Everyone else sees cells.
const TISSUES = Object.fromEntries(Object.entries({
  brain: 'neuro neurology psychiatry', bone: 'ortho maxfac dental rheumatology rehab radiology', gut: 'gensurg paedsurg surggastro gastro', skin: 'plastic dermatology', eye: 'eye', ear: 'ent',
  vessels: 'vascular interventional', heart: 'cardiothoracic cardiology', lung: 'respiratory anaesthesia critical', kidney: 'urology urogynae nephrology', womb: 'obgyn matfetal neonatal', blood: 'medicine haematology infectious emergency',
}).flatMap(([t, keys]) => keys.split(' ').map((k) => [k, t])));
window.tissueOf = (p) => TISSUES[specOf(p?.field) || specOf(p?.rotation)] || 'cells';
