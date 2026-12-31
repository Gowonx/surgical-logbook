# surgical-logbook
digital logbook for medical students, interns or residents, even practitioners

A static, offline web app. Host this folder as it is on any HTTPS host. There is no build step and no server code in the private logbook.

- `lists.js`: orthopaedic, neurosurgical and intern lists, required numbers, role levels, cadres and hospitals
- `specialties.js`: every other specialty and its procedures, and the general procedures
- `app.js`: screens, case form, progress, backup and restore
- `desk.js`, `desk.css`: the layout for laptops, desktops and tablets, used in windows at least 760 px wide. A phone does not load `desk.css`. The data, the rules and most of the wording stay in the other files, so a change there reaches both
- `report.js`: the PDF
- `onboard.js`: the STITCH setup steps (one question to a screen) and the sign-in screens. The hospital and firm lists are in `lists.js`
- `sign.js`: supervisor sign-off. Signatures are pen strokes kept inside each case, and go when the signed details change
- `institution.js`: joining an institution, verified sign-off by QR code, the coordinator's page. Off unless `config.js` names a server
- `server/`: the database and the account function (Supabase). `server/build-test.sh` makes the test copy in `test/`
- `store.js`: on-device storage (IndexedDB)
- `cloth.svg`: the kanga-inspired cloth pattern. The only border is one thread along the menu, with a stitch at the open page (`placeStitch` in `app.js`). Cases are drawn as cross-stitches (`yearCloth` and `seam` in `app.js`)
- `tissue/`: on a phone, the teal carries a quiet print for the person's specialty and melts into the page. One file for each specialty, named by its key in `specialties.js` (`tissueOf`), and `cells.png` for everyone else. Each is the left half, in white; `style.css` mirrors it. `sw.js` keeps only the prints that were shown
- `sw.js`: offline copy. Raise `VERSION` with every release, or phones keep the old one.
- `vendor/`: jsPDF 4.2.1 and jsPDF-AutoTable 5.0.9 (MIT), Figtree (SIL OFL)

Entries belong to the web address they were made on. Moving the app to another address leaves them behind, unless users restore a backup.
