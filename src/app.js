import * as F from './fb.js';
import * as G from './grading.js';
import { toMasc, toFem } from './arabic.js';
import * as A11Y from './a11y.js';
import * as Q from './quiz.js';
import * as TH from './thermo.js';
import * as HR from './hours.js';
import * as PT from './participation.js';
import * as DND from './dnd.js';
import * as SS from './schoolsearch.js';
import { categories, catFrench, itemFrench, words, statusVals, priorities, visVals } from './constants.js';

/* ---------- configuration ---------- */
const CFG0 = window.ROOTS_CONFIG || {};
/* Room for many schools on the free plan: a large school can have its own free Firebase project (its own 50,000 reads
   a day). config.js lists them under `schools`, each with a short key; the school's members open
   app.pathwayslearn.com/?s=KEY once and this browser remembers it. Everyone else uses the main project. */
const SPACE = (() => {
  let k = '';
  try { const q = new URLSearchParams(location.search).get('s'); if (q !== null) { k = q.trim().toLowerCase(); if (k && CFG0.schools && CFG0.schools[k]) localStorage.setItem('roots-space', k); else localStorage.removeItem('roots-space'); } else k = localStorage.getItem('roots-space') || ''; } catch (e) {}
  return CFG0.schools && CFG0.schools[k] ? k : '';
})();
const CFG = SPACE ? { ...CFG0, firebase: CFG0.schools[SPACE].firebase, spaceName: CFG0.schools[SPACE].name || '' } : CFG0;
const configured = CFG.firebase && CFG.firebase.apiKey && !String(CFG.firebase.apiKey).startsWith('PASTE');
const DEFAULT_GRADES = ['KG1', 'KG2', ...Array.from({ length: 12 }, (_, i) => 'Grade ' + (i + 1))];
const DEFAULT_CLASSES = ['A', 'B', 'C', 'D'];
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
// Young students without their own email sign up with a username. Behind the scenes the account gets an address
// on a mail-less domain, so no email is ever sent and none needs confirming. Such accounts can only be students.
const USER_DOMAIN = 'students.pathwayslearn.com';
const isUserAcct = e => String(e || '').toLowerCase().endsWith('@' + USER_DOMAIN);
const cleanUser = u => String(u || '').trim().toLowerCase().replace(/\s+/g, '');
const loginEmail = id => { const x = String(id || '').trim(); return x.includes('@') ? x : cleanUser(x) + '@' + USER_DOMAIN; };
const shownEmail = e => isUserAcct(e) ? L('username', 'اسم المستخدم', 'identifiant') + ': ' + String(e).split('@')[0] : String(e || '');
let useUsername = false, signingUp = false;
function setUseUsername(v) { useUsername = !!v; flash = ''; render(); }
const AUTH_KEEP = ['aEmail', 'aPass', 'aUser', 'aName', 'aGrade', 'aClass', 'aContact', 'aSchool', 'aCode', 'schoolSearch'];

/* ---------- wording (EN / AR / FR) ---------- */
const more = {
  en: {
    signIn: 'Sign in', signUp: 'Create account', password: 'Password', forgot: 'Forgot password?',
    haveAccount: 'Already have an account? Sign in', needAccount: 'New here? Create an account',
    joinSchool: 'Join my school', newSchool: 'Register a new school', schoolCode: 'School code', findSchool: 'Find school',
    codeHint: 'Ask your school or class representative for the 6-letter school code.', codeNotFound: 'No school found with this code. Check it and try again.',
    schoolName: 'School name', newSchoolHint: 'You will be the school administrator. You can invite representatives and parents with your school code.',
    childClass: "Your child's grade and class", childHint: 'If you have children in several classes, choose one. The school admin can change it later.',
    verifyTitle: 'Confirm your email', verifyText: 'We sent a confirmation link to', resend: 'Send the link again', iVerified: "I've confirmed — continue",
    notVerifiedYet: 'Not confirmed yet. Open the link in the email, then try again.',
    pendingTitle: 'Waiting for approval', pendingText: 'Your account was created. Your class representative or the school admin must approve it before you can see class information.',
    signOut: 'Sign out', members: 'Members', account: 'My account', approve: 'Approve', unapprove: 'Remove approval',
    approved: 'Approved', waiting: 'Waiting', role: 'Role', edit: 'Edit', del: 'Delete', close: 'Close', confirm: 'Confirm',
    resetSent: 'A password-reset link has been sent to your email.', verifySent: 'Confirmation link sent.',
    titleReq: 'A title is required.', nameReq: 'Please enter a name.', saved: 'Saved.',
    updates: 'New updates are available — tap to refresh', loading: 'Loading…',
    notConfigured: 'This app is not connected to its database yet (config.js).',
    loadErr: 'Some information could not be loaded. Check your connection, or ask the admin to check your access.',
    writeErr: 'Could not save. You may not have permission, or you are offline.',
    delConcern: 'Delete this concern permanently?', yourClass: 'Your class', newMembers: 'Waiting for approval',
    repDirectory: 'Class representatives — contact your rep about class matters', assignHint: 'To make someone a representative, open Members and change their role.',
    reportsHint: 'Generate a printable summary and download records', exportAll: 'Download full JSON backup',
    fullName: 'Full name', changeName: 'Update name', sendReset: 'Email me a password-reset link', language: 'Language',
    parentRole: 'Parent', repRole: 'Representative', adminRole: 'School admin', allClasses: 'All', noMembers: 'No members yet',
    visParentHint: 'Private: only your class representative sees it. Representative and school: the school administration sees it too.',
    schoolSettings: 'School settings', inviteTitle: 'Invite people', inviteText: 'Share this code or link with representatives and parents. They choose their class when they sign up, then you or the class rep approve them.',
    joinLink: 'Join link', copy: 'Copy', copied: 'Copied ✓', gradesLabel: 'Grades (one per line)', classesLabel: 'Class sections (comma-separated)',
    gradesHint: 'Changing names here does not move existing records.', schools: 'Schools', schoolsHint: 'Every school registered on Pathways LMS',
    created: 'Created', tagline: 'Pathways LMS'
  },
  ar: {
    signIn: 'تسجيل الدخول', signUp: 'إنشاء حساب', password: 'كلمة المرور', forgot: 'نسيتِ كلمة المرور؟',
    haveAccount: 'لديكِ حساب؟ سجّلي الدخول', needAccount: 'جديدة هنا؟ أنشئي حساباً',
    joinSchool: 'الانضمام إلى مدرستي', newSchool: 'تسجيل مدرسة جديدة', schoolCode: 'كود المدرسة', findSchool: 'ابحثي عن المدرسة',
    codeHint: 'اطلبي كود المدرسة المكوّن من ٦ أحرف من المدرسة أو ممثل الفصل.', codeNotFound: 'لا توجد مدرسة بهذا الكود. تحققي منه وحاولي مجدداً.',
    schoolName: 'اسم المدرسة', newSchoolHint: 'ستكونين مسؤولة المدرسة، ويمكنك دعوة الممثلين وأولياء الأمور بكود المدرسة.',
    childClass: 'صف وفصل طفلك', childHint: 'إذا كان لديكِ أبناء في أكثر من فصل، اختاري فصلاً واحداً، ويمكن للإدارة تعديله لاحقاً.',
    verifyTitle: 'تأكيد البريد الإلكتروني', verifyText: 'أرسلنا رابط التأكيد إلى', resend: 'إعادة إرسال الرابط', iVerified: 'أكدتُ البريد — متابعة',
    notVerifiedYet: 'لم يتم التأكيد بعد. افتحي الرابط في البريد ثم حاولي مرة أخرى.',
    pendingTitle: 'بانتظار الموافقة', pendingText: 'تم إنشاء حسابك. يجب أن يوافق ممثل الفصل أو إدارة المدرسة عليه قبل عرض بيانات الفصل.',
    signOut: 'تسجيل الخروج', members: 'الأعضاء', account: 'حسابي', approve: 'موافقة', unapprove: 'إلغاء الموافقة',
    approved: 'مُعتمد', waiting: 'بانتظار الموافقة', role: 'الدور', edit: 'تعديل', del: 'حذف', close: 'إغلاق', confirm: 'تأكيد',
    resetSent: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك.', verifySent: 'تم إرسال رابط التأكيد.',
    titleReq: 'العنوان مطلوب.', nameReq: 'يرجى كتابة الاسم.', saved: 'تم الحفظ.',
    updates: 'توجد تحديثات جديدة — اضغطي للتحديث', loading: 'جارٍ التحميل…',
    notConfigured: 'التطبيق غير متصل بقاعدة البيانات بعد.',
    loadErr: 'تعذّر تحميل بعض البيانات. تحققي من الاتصال أو اطلبي من الإدارة مراجعة صلاحياتك.',
    writeErr: 'تعذّر الحفظ. ربما لا توجد صلاحية أو أنتِ غير متصلة.',
    delConcern: 'حذف هذه الملاحظة نهائياً؟', yourClass: 'فصلك', newMembers: 'بانتظار الموافقة',
    repDirectory: 'ممثلو الفصول — تواصلي مع ممثل فصلك في شؤون الفصل', assignHint: 'لتعيين ممثل فصل، افتحي صفحة الأعضاء وغيّري الدور.',
    reportsHint: 'عرض ملخص قابل للطباعة وتنزيل البيانات', exportAll: 'تنزيل نسخة JSON كاملة',
    fullName: 'الاسم الكامل', changeName: 'تحديث الاسم', sendReset: 'أرسلي لي رابط إعادة تعيين كلمة المرور', language: 'اللغة',
    parentRole: 'ولي أمر', repRole: 'ممثل الفصل', adminRole: 'إدارة المدرسة', allClasses: 'الكل', noMembers: 'لا يوجد أعضاء بعد',
    visParentHint: 'خاصة: يراها ممثل الفصل فقط. ممثل الفصل والإدارة: تراها إدارة المدرسة أيضاً.',
    schoolSettings: 'إعدادات المدرسة', inviteTitle: 'دعوة الأعضاء', inviteText: 'شاركي هذا الكود أو الرابط مع الممثلين وأولياء الأمور. يختارون فصلهم عند التسجيل، ثم توافقين أنتِ أو ممثل الفصل عليهم.',
    joinLink: 'رابط الانضمام', copy: 'نسخ', copied: 'تم النسخ ✓', gradesLabel: 'الصفوف (صف في كل سطر)', classesLabel: 'الفصول (مفصولة بفواصل)',
    gradesHint: 'تغيير الأسماء هنا لا ينقل السجلات الحالية.', schools: 'المدارس', schoolsHint: 'كل المدارس المسجلة في Pathways LMS',
    created: 'تاريخ التسجيل', tagline: 'Pathways LMS'
  },
  fr: {
    signIn: 'Se connecter', signUp: 'Créer un compte', password: 'Mot de passe', forgot: 'Mot de passe oublié ?',
    haveAccount: 'Déjà un compte ? Se connecter', needAccount: 'Nouveau ? Créer un compte',
    joinSchool: 'Rejoindre mon école', newSchool: 'Inscrire une nouvelle école', schoolCode: "Code de l'école", findSchool: "Trouver l'école",
    codeHint: "Demandez le code à 6 caractères à l'école ou au parent délégué.", codeNotFound: 'Aucune école avec ce code. Vérifiez et réessayez.',
    schoolName: "Nom de l'école", newSchoolHint: "Vous serez administrateur de l'école et pourrez inviter délégués et parents avec le code.",
    childClass: 'Niveau et classe de votre enfant', childHint: 'Si vous avez plusieurs enfants, choisissez une classe. La direction pourra la modifier.',
    verifyTitle: 'Confirmez votre e-mail', verifyText: 'Un lien de confirmation a été envoyé à', resend: 'Renvoyer le lien', iVerified: "J'ai confirmé — continuer",
    notVerifiedYet: "Pas encore confirmé. Ouvrez le lien dans l'e-mail, puis réessayez.",
    pendingTitle: "En attente d'approbation", pendingText: 'Votre compte est créé. Le parent délégué ou la direction doit l’approuver avant l’accès aux informations de la classe.',
    signOut: 'Se déconnecter', members: 'Membres', account: 'Mon compte', approve: 'Approuver', unapprove: "Retirer l'approbation",
    approved: 'Approuvé', waiting: 'En attente', role: 'Rôle', edit: 'Modifier', del: 'Supprimer', close: 'Fermer', confirm: 'Confirmer',
    resetSent: 'Un lien de réinitialisation a été envoyé.', verifySent: 'Lien de confirmation envoyé.',
    titleReq: 'Le titre est obligatoire.', nameReq: 'Veuillez saisir un nom.', saved: 'Enregistré.',
    updates: 'Nouvelles mises à jour — touchez pour actualiser', loading: 'Chargement…',
    notConfigured: "L'application n'est pas encore reliée à sa base de données.",
    loadErr: "Certaines informations n'ont pas pu être chargées. Vérifiez la connexion ou vos droits d'accès.",
    writeErr: "Enregistrement impossible : droits insuffisants ou hors connexion.",
    delConcern: 'Supprimer définitivement ce point ?', yourClass: 'Votre classe', newMembers: "En attente d'approbation",
    repDirectory: 'Parents délégués — contactez votre délégué pour les questions de classe', assignHint: 'Pour nommer un délégué, ouvrez Membres et changez son rôle.',
    reportsHint: 'Imprimer le récapitulatif et exporter les données', exportAll: 'Télécharger la sauvegarde JSON complète',
    fullName: 'Nom complet', changeName: 'Mettre à jour le nom', sendReset: 'Recevoir un lien de réinitialisation', language: 'Langue',
    parentRole: 'Parent', repRole: 'Parent délégué', adminRole: 'Direction', allClasses: 'Toutes', noMembers: 'Aucun membre',
    visParentHint: 'Privé : seul le délégué le voit. Délégué et direction : la direction le voit aussi.',
    schoolSettings: "Paramètres de l'école", inviteTitle: 'Inviter', inviteText: "Partagez ce code ou ce lien avec les délégués et les parents. Ils choisissent leur classe à l'inscription, puis vous ou le délégué les approuvez.",
    joinLink: "Lien d'inscription", copy: 'Copier', copied: 'Copié ✓', gradesLabel: 'Niveaux (un par ligne)', classesLabel: 'Classes (séparées par des virgules)',
    gradesHint: 'Renommer ici ne déplace pas les fiches existantes.', schools: 'Écoles', schoolsHint: 'Toutes les écoles inscrites sur Pathways LMS',
    created: 'Créée le', tagline: 'Pathways LMS'
  }
};
['en', 'ar', 'fr'].forEach(l => Object.assign(words[l], more[l]));
words.en.overview = 'School improvement overview';

/* ---------- state ---------- */
let lang = 'en';
try { lang = localStorage.getItem('roots-lang') || (navigator.language || '').slice(0, 2); if (!words[lang]) lang = 'en'; } catch (e) {}
const params = new URLSearchParams(location.search);
let joinCode = (params.get('join') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
// Class join links: ?join=CODE&g=Grade%205&c=A&r=student pre-select the class and role on sign-up.
const preGrade = String(params.get('g') || '').slice(0, 40), preClass = String(params.get('c') || '').slice(0, 20), preRole = ['parent', 'student', 'teacher'].includes(params.get('r')) ? params.get('r') : '';
// E² Lesson Planner hand-off: pathwayslearn.com/e2-mini sends a lesson as #e2=<base64url JSON> (kept in the URL fragment, never sent to a server).
let e2Import = null;
try {
  const h = new URLSearchParams(location.hash.slice(1)).get('e2');
  if (h) { sessionStorage.setItem('roots-e2-import', h); history.replaceState(null, '', location.pathname + location.search); }
  const raw = sessionStorage.getItem('roots-e2-import');
  if (raw) {
    const j = JSON.parse(decodeURIComponent(escape(atob(raw.replace(/-/g, '+').replace(/_/g, '/')))));
    if (j && typeof j === 'object' && j.v === 1) e2Import = { title: String(j.title || '').slice(0, 160), objective: String(j.objective || '').slice(0, 300), content: String(j.content || '').slice(0, 20000), resourceUrl: String(j.resourceUrl || '').slice(0, 500), blueprint: j.blueprint && typeof j.blueprint === 'object' ? j.blueprint : {} };
  }
} catch (e) { try { sessionStorage.removeItem('roots-e2-import'); } catch (x) {} }
let page = '', grade = 'All', cls = 'All', tab = 0, editing = null, search = '', checkDirty = false, pendingRender = false;
const preNew = params.get('new') === '1' && !joinCode;
let authMode = joinCode || preNew ? 'signup' : 'signin', signupKind = preNew ? 'new' : 'join', foundSchool = null, signupRole = preRole || 'parent';
let openCourse = null, courseTab = 'lessons', openLesson = null, openAssign = null, gbCourse = '', attCourse = '', attDate = '', lessonUnsubs = [], viewUnsubs = [], S_lessons = [], S_att = [], S_key = null;
let authState = configured ? 'loading' : 'config', authUser = null, me = null, school = null, flash = '', isOwner = false, allSchools = [];
const ISO = 'AF AX AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BQ BA BW BV BR IO BN BG BF BI CV KH CM CA KY CF TD CL CN CX CC CO KM CG CD CK CR CI HR CU CW CY CZ DK DJ DM DO EC EG SV GQ ER EE SZ ET FK FO FJ FI FR GF PF TF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HM VA HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MH MQ MR MU YT MX FM MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK MP NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL SH KN LC MF PM VC WS SM ST SA SN RS SC SL SG SX SK SI SB SO ZA GS SS ES LK SD SR SJ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UM UY UZ VU VE VN VG VI WF EH YE ZM ZW'.split(' ');
function countryName(c) { try { return new Intl.DisplayNames([lang], { type: 'region' }).of(c) || c; } catch (e) { return c; } }
function countryOptions() { return ['', ...ISO.slice().sort((a, b) => countryName(a).localeCompare(countryName(b), lang))]; }
let joinCountry = '', dirSchools = null, dirPick = '', showCodeBox = false, allDirectory = {}, mySchoolDir = undefined, allRequests = [], myReq = undefined, codeHit = null, autoListed = false;
let fb = null, unsubs = [], profileUnsub = null, schoolUnsub = null, subKey = '', loadError = false;
const S = { exNotes: [], timetable: [], kidTT: {}, toMark: [], users: [], reps: [], issueSets: {}, meetings: [], checks: {}, courses: [], assignments: [], subs: [], attendance: [], news: [], students: [], kids: {}, kidSubs: {}, kidAtt: {}, kidAssign: {}, kidCourses: {} };

/* University mode: a university uses the same app with university words (years, departments, lecturers, campus, transcripts) and no parents. */
let signupInst = 'school';
const UNI_GRADES = ['Year 1', 'Year 2', 'Year 3', 'Year 4', 'Year 5', 'Postgraduate'], UNI_CLASSES = ['General'];
const uniMode = () => typeof school !== 'undefined' && school ? school.kind === 'university'
  : (typeof foundSchool !== 'undefined' && foundSchool && typeof signupKind !== 'undefined' && signupKind === 'join') ? foundSchool.kind === 'university'
  : (typeof signupKind !== 'undefined' && signupKind === 'new' && signupInst === 'university');
const UNI_WORDS = {
  en: { grade: 'Year', class: 'Department', allClasses: 'All', all: 'All years', gradesLabel: 'Years or levels (one per line)', classesLabel: 'Departments or programmes (comma-separated)', childClass: 'Your year and department', adminRole: 'University admin', admin: 'University administrator', repRole: 'Student representative', rep: 'Student representative', schoolName: 'University name', schoolCode: 'University code', joinSchool: 'Join my university', newSchool: 'Register a new university', schoolSettings: 'University settings', school: 'Whole university', schools: 'Schools and universities', codeHint: 'Ask your university or department for the 6-letter university code.', codeNotFound: 'No university found with this code. Check it and try again.', newSchoolHint: 'You will be the university administrator. You can invite lecturers and students with your university code.', pendingText: 'Your account was created. Your department or the university admin must approve it before you can see course information.', inviteText: 'Share this code or link with lecturers and students. Students choose their year and department when they sign up, then you approve them.' },
  ar: { grade: 'السنة الدراسية', class: 'القسم', allClasses: 'الكل', all: 'كل السنوات', gradesLabel: 'السنوات أو المستويات (واحدة في كل سطر)', classesLabel: 'الأقسام أو البرامج (مفصولة بفواصل)', childClass: 'سنتك الدراسية وقسمك', adminRole: 'إدارة الجامعة', admin: 'إدارة الجامعة', repRole: 'ممثل الطلاب', rep: 'ممثل الطلاب', schoolName: 'اسم الجامعة', schoolCode: 'كود الجامعة', joinSchool: 'الانضمام إلى جامعتي', newSchool: 'تسجيل جامعة جديدة', schoolSettings: 'إعدادات الجامعة', school: 'الجامعة بالكامل' },
  fr: { grade: 'Année', class: 'Département', allClasses: 'Tous', all: 'Toutes les années', gradesLabel: 'Années ou niveaux (un par ligne)', classesLabel: 'Départements ou filières (séparés par des virgules)', childClass: 'Votre année et département', adminRole: 'Administration de l’université', admin: 'Administration de l’université', repRole: 'Délégué étudiant', rep: 'Délégué étudiant', schoolName: 'Nom de l’université', schoolCode: 'Code de l’université', joinSchool: 'Rejoindre mon université', newSchool: 'Inscrire une nouvelle université', schoolSettings: 'Paramètres de l’université', school: 'Toute l’université' }
};
const UNI_SWAP = {
  en: [[/School building/g, 'Campus'], [/school building/g, 'campus'], [/Class in school/g, 'Class on campus'], [/In school/g, 'On campus'], [/\bin school\b/g, 'on campus'], [/Whole school/g, 'Whole university'], [/\bPrincipal\b/g, 'Registrar'], [/Report cards/g, 'Transcripts'], [/Report card/g, 'Transcript'], [/report cards/g, 'transcripts'], [/\bschools\b/g, 'universities'], [/\bSchools\b/g, 'Universities'], [/\bschool’s\b/g, 'university’s'], [/\bschool\b/g, 'university'], [/\bSchool\b/g, 'University'], [/\bTeachers\b/g, 'Lecturers'], [/\bteachers\b/g, 'lecturers'], [/\bTeacher\b/g, 'Lecturer'], [/\bteacher\b/g, 'lecturer'], [/class representative/g, 'student representative'], [/grade and class/g, 'year and department'], [/, students and parents/g, ' and students'], [/ and parents\b/g, ''], [/students \(or parents\)/g, 'students']],
  ar: [[/مبنى المدرسة/g, 'الحرم الجامعي'], [/مدير المدرسة/g, 'مسجل الكلية'], [/إدارة المدرسة/g, 'إدارة الجامعة'], [/المدارس/g, 'الجامعات'], [/مدارس/g, 'جامعات'], [/المدرسة/g, 'الجامعة'], [/مدرستك/g, 'جامعتك'], [/مدرستي/g, 'جامعتي'], [/مدرسة/g, 'جامعة'], [/المعلمين/g, 'المحاضرين'], [/معلم\/ة/g, 'محاضر/ة'], [/المعلم/g, 'المحاضر'], [/معلم/g, 'محاضر'], [/الشهادات/g, 'كشوف الدرجات'], [/الشهادة/g, 'كشف الدرجات'], [/الصف والفصل/g, 'السنة والقسم']],
  fr: [[/l’école/g, 'l’université'], [/l'école/g, "l'université"], [/écoles/g, 'universités'], [/École/g, 'Université'], [/école/g, 'université'], [/Bulletins/g, 'Relevés de notes'], [/Bulletin/g, 'Relevé de notes'], [/Élèves/g, 'Étudiants'], [/élèves/g, 'étudiants'], [/Élève/g, 'Étudiant'], [/élève/g, 'étudiant']]
};
const uniText = v => { if (typeof v !== 'string' || !uniMode()) return v; let r = v; (UNI_SWAP[lang] || UNI_SWAP.en).forEach(([a, b]) => { r = r.replace(a, b); }); return r; };
// How Arabic speaks to the reader: 'm' (man or boy), 'f' (woman or girl). Unset reads as the usual masculine form.
let addr = '';
try { addr = localStorage.getItem('roots-addr') || ''; } catch (e) {}
const addrOk = a => a === 'm' || a === 'f';
const arAddr = s => addr === 'f' ? toFem(s) : toMasc(s);
const t0 = k => { if (uniMode()) { const u = (UNI_WORDS[lang] && UNI_WORDS[lang][k]) || UNI_WORDS.en[k]; if (u && (lang === 'en' || (UNI_WORDS[lang] && UNI_WORDS[lang][k]))) return u; } return uniText((words[lang] && words[lang][k]) || words.en[k] || k); };
const t = k => lang === 'ar' ? arAddr(t0(k)) : t0(k);
const L = (en, ar, fr) => lang === 'ar' ? arAddr(uniText(ar)) : uniText(lang === 'fr' ? fr : en);
const L0 = (en, ar, fr) => lang === 'ar' ? arAddr(ar) : lang === 'fr' ? fr : en; // never swapped to university words
/* Transcript grade points (4.0 scale) */
const GPA_SCALE = [[93, 'A', 4], [90, 'A-', 3.7], [87, 'B+', 3.3], [83, 'B', 3], [80, 'B-', 2.7], [77, 'C+', 2.3], [73, 'C', 2], [70, 'C-', 1.7], [67, 'D+', 1.3], [60, 'D', 1], [0, 'F', 0]];
const letterFor = p => GPA_SCALE.find(x => p >= x[0]);
const credits = c => { const n = Number(c && c.credits); return isFinite(n) && n > 0 ? Math.min(20, n) : 0; };
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowHM = () => { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const today = () => new Date().toISOString().slice(0, 10);
// Free-plan friendly loading: by default everyone loads only work due in the last 30 days (and anything due later),
// so each sign-in reads about the same number of records in June as in January. "Show the whole year" loads the rest.
const WIN_DAYS = 30;
let fullYear = false;
// Students and parents start light: Home loads work due in the last 14 days and later, and only today's and
// yesterday's attendance (the thermometer needs no more). Opening Progress, a child's page, a report or the calendar
// widens it to the usual 30 days and a week of attendance, so those pages show exactly what they did before.
let familyWide = false;
const famLite = () => !fullYear && !familyWide && !!me && (me.role === 'student' || me.role === 'parent');
const FAM_DAYS = 14, WIDE_PAGES = ['progress', 'children', 'report', 'calendar', 'reportcards'];
// The head of school's Home loads only what Home shows: members waiting for approval, work due from today, and
// today's classes. Any other page (members, classes, dashboard, gradebook, messages…) loads the whole school as before.
let adminWide = false;
const ADMIN_LITE_PAGES = ['home', 'news', 'help', 'account'];
const adminLite = () => !adminWide && !fullYear && !!me && me.role === 'admin';
function widenAdmin(p) { if (adminWide || !adminLite() || ADMIN_LITE_PAGES.includes(p)) return; adminWide = true; subKey = ''; if (me && me.approved) startData(); }
function widenFamily(p) { if (familyWide || !famLite() || !WIDE_PAGES.includes(p)) return; familyWide = true; subKey = ''; if (me && me.approved) startData(); }
const winSince = () => new Date(Date.now() - (fullYear ? 400 : famLite() ? FAM_DAYS : WIN_DAYS) * 864e5).toISOString().slice(0, 10);
const attSince = () => new Date(Date.now() - (fullYear ? 400 : famLite() ? 1 : 7) * 864e5).toISOString().slice(0, 10); // attendance: last week (Home: today and yesterday)
const dueKeyOf = d => d || '9999-12-31';
const win = () => fullYear ? [] : [F.where('dueKey', '>=', winSince())];
function showWholeYear() { fullYear = true; subKey = ''; workKey = ''; if (me && me.approved) startData(); render(); }
const histNote = () => fullYear ? '' : `<p class="hint no-print">${L('Showing work due in the last 30 days and later.', 'يظهر العمل المستحق خلال آخر ٣٠ يوماً وما بعده.', 'Travail des 30 derniers jours et à venir.')} <a href="#" onclick="showWholeYear();return false">${L('Show the whole year', 'عرض السنة كاملة', 'Toute l’année')}</a></p>`;
// Files on homework need Cloud Storage, which needs Firebase's pay-as-you-go plan. config.js switches it on.
const FILES = CFG.files === true;
// Daily-use guard. Firebase's free plan allows 50,000 database reads a day, counted from midnight in California.
// Each device counts the records it downloads and adds them to schools/{id}/usage/{day} every few minutes.
// From 40,000, students, parents and teachers skip announcements and Parent Voice until the count resets.
const FREE_READS = 50000, LITE_AT = 40000;
// All schools share one Firebase project, so the 50,000 is for every school together. Each device adds its reads to its
// school's counter and to one counter for all schools (usageAll/{day}). From 40,000 in all, the schools using the most
// (a quarter or more of today's total) pause announcements and Parent Voice first; from 46,000 every school does,
// so the app never runs out. Only the Pathways owner sees the numbers.
const BUSY_SHARE = 0.25, ALL_LITE_AT = 46000;
let lite = false, usageNow = null, usageAll = null, quotaHit = false, readsPending = 0, ownerUsage = null, ownerUsageDay = '';
const quotaDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
function resetTime() {
  const now = new Date(), la = new Date(now.toLocaleString('en-US', { timeZone: 'America/Los_Angeles' }));
  const next = new Date(now.getTime() + ((24 * 3600e3) - ((la.getHours() * 3600 + la.getMinutes() * 60 + la.getSeconds()) * 1e3)));
  return next.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}
const counted = fn => { let first = true; return s => {
  if (!s.metadata.fromCache) { readsPending += typeof s.docChanges === 'function' ? (first ? Math.max(1, s.size) : s.docChanges().length) : 1; first = false; }
  fn(s); }; };
const snap = (q, fn, err) => F.onSnapshot(q, counted(fn), err);
// Every device adds to the same two counters, so when a whole school signs in together those writes queue up
// (and a phone sends its writes in order, so a hand-in can wait behind them). Each device therefore waits a random
// part of the 5 minutes before its first add, and adds only once it has 30 or more reads to report (or the app closes).
async function flushReads(force) {
  if (!fb || !me || !me.approved || !sid() || readsPending < (force === true ? 1 : 30)) return;
  const raw = Math.min(readsPending, 4500); readsPending -= raw;
  const n = Math.round(raw * 1.1);
  try { await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'usage', quotaDay()), { reads: F.increment(n) }, { merge: true }); } catch (e) {}
  try { await F.setDoc(F.doc(fb.fs, 'usageAll', quotaDay()), { reads: F.increment(n) }, { merge: true }); } catch (e) {}
}
async function checkUsage() {
  if (!fb || !me || !me.approved || !sid()) return;
  try { const d = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'usage', quotaDay())); usageNow = d.exists() ? Number(d.data().reads) || 0 : 0; } catch (e) { return; }
  try { const g = await F.getDoc(F.doc(fb.fs, 'usageAll', quotaDay())); usageAll = Math.max(usageNow, g.exists() ? Number(g.data().reads) || 0 : 0); } catch (e) { usageAll = usageNow; }
  const want = !isAdmin() && (usageAll >= ALL_LITE_AT || (usageAll >= LITE_AT && usageNow >= usageAll * BUSY_SHARE));
  if (want !== lite) { lite = want; subKey = ''; startData(); }
  softRender();
}
setTimeout(() => { flushReads(); setInterval(flushReads, 5 * 60e3); }, Math.random() * 5 * 60e3);
setInterval(checkUsage, 15 * 60e3);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flushReads(true); });
function usageBanner() {
  if (quotaHit) return `<div class="notice">${L('Pathways LMS is very busy, so new information can’t load right now. It works again at', 'Pathways LMS مزدحم جداً، لذلك لا يمكن تحميل معلومات جديدة الآن. يعود للعمل الساعة', 'Pathways LMS est très chargé. Retour à')} ${resetTime()}.</div>`;
  if (lite) return `<div class="notice">${L('Pathways LMS is very busy today, so announcements and Parent Voice are paused until', 'Pathways LMS مزدحم جداً اليوم، لذلك توقفت الإعلانات وصوت أولياء الأمور مؤقتاً حتى الساعة', 'Pathways LMS est très chargé : annonces et Voix des parents en pause jusqu’à')} ${resetTime()}.</div>`;
  if (isOwner && usageAll !== null && (page === 'home' || page === 'schools')) { const p = Math.round(usageAll / FREE_READS * 100);
    return `<div class="${p >= 70 ? 'notice' : 'hint'} no-print" style="margin-bottom:10px">${L('Free database use today, all schools', 'استخدام قاعدة البيانات المجاني اليوم، كل المدارس', 'Utilisation gratuite aujourd’hui, toutes les écoles')}: ${L('about', 'حوالي', 'environ')} ${usageAll.toLocaleString()} / ${FREE_READS.toLocaleString()} (${p}%) · ${L('resets at', 'يُصفَّر الساعة', 'remise à zéro à')} ${resetTime()}</div>`; }
  return '';
}
const uid = () => authUser && authUser.uid;
const sid = () => me && me.schoolId;
const GR = () => (school && Array.isArray(school.grades) && school.grades.length ? school.grades : DEFAULT_GRADES);
const CL = () => (school && Array.isArray(school.classes) && school.classes.length ? school.classes : DEFAULT_CLASSES);
const isAdmin = () => me && me.role === 'admin';
const isRep = () => me && me.role === 'rep';
const isStaff = () => isAdmin() || isRep();
const isTeacher = () => me && me.role === 'teacher';
const isStudent = () => me && me.role === 'student';
const isParent = () => me && me.role === 'parent';
const canTeach = () => isAdmin() || isTeacher();
const roleLabel = r => r === 'teacher' ? L('Teacher', 'معلم/ة', 'Enseignant') : r === 'student' ? L('Student', 'طالب/ة', 'Élève') : t(r === 'admin' ? 'adminRole' : r === 'rep' ? 'repRole' : 'parentRole');
const catLabel = c => { const i = categories.findIndex(a => a[0] === c); return i < 0 ? c : lang === 'fr' ? catFrench[i] : lang === 'ar' ? categories[i][1] : categories[i][0]; };
const checkKey = (g, c) => (g + '_' + c).replace(/[^A-Za-z0-9_]/g, '-');
const allIssues = () => { const m = new Map(); Object.values(S.issueSets).forEach(set => set.forEach(i => m.set(i.id, i))); return [...m.values()]; };
const filtered = items => items.filter(x => (grade === 'All' || x.grade === grade) && (cls === 'All' || x.class === cls));
const viewIssues = () => filtered(allIssues()).sort((a, b) => String(b.created || '').localeCompare(String(a.created || '')) || String(b.id).localeCompare(String(a.id)));
const activeCount = arr => arr.filter(x => !['closed', 'rejected', 'duplicate'].includes(x.status)).length;
const tag = s => `<span class="pill ${s === 'High' || s === 'Urgent' ? 'red' : ['reported', 'verified', 'presented'].includes(s) ? 'gold' : ''}">${esc(t(s))}</span>`;
const val = id => { const el = document.getElementById(id); return el ? el.value : ''; };
const scol = name => F.collection(fb.fs, 'schools', sid(), name);
const sdoc = (name, id) => F.doc(fb.fs, 'schools', sid(), name, id);
const joinUrl = code => location.origin + location.pathname + '?join=' + code + (SPACE ? '&s=' + SPACE : '');
function pagesFor() {
  let p;
  if (isAdmin()) p = ['home', 'dashboard', 'courses', 'classes', 'gradebook', 'attendance', 'timetable', 'hours', 'recordings', 'offices', 'calendar', 'inbox', 'news', 'concerns', 'checklist', 'meetings', 'representatives', 'members', 'reports', 'schoolSettings'];
  else if (isTeacher()) p = ['home', 'courses', 'timetable', 'recordings', 'offices', 'gradebook', 'attendance', 'calendar', 'inbox', 'news', 'members', ...(hoursOn() ? ['hours'] : [])];
  else if (isStudent()) p = ['home', 'timetable', 'recordings', 'offices', 'courses', 'progress', 'calendar', 'inbox', 'news'];
  else if (isRep()) p = ['dashboard', 'news', 'concerns', 'checklist', 'meetings', 'representatives', 'members', 'reports'];
  else p = ['home', 'children', 'timetable', 'recordings', 'offices', 'calendar', 'inbox', 'news', 'dashboard', 'concerns', 'meetings', 'representatives'];
  // Parent Voice pages (concerns, class checklist, meetings, representatives) are for schools with parents.
  if (uniMode()) p = p.filter(x => !['concerns', 'checklist', 'meetings', 'representatives'].includes(x));
  p.push('help', 'account');
  if (isOwner) p.push('schools');
  return p;
}
const ICONS = { hours: '⏱', classes: '🏷', help: '?', timetable: '🗓', recordings: '🎥', offices: '🏫', home: '⌂', report: '▤', calendar: '📅', inbox: '✉', courses: '📘', course: '📘', gradebook: '▦', attendance: '✓', news: '📣', progress: '📈', children: '👪', dashboard: '◫', checklist: '☑', concerns: '◉', meetings: '▣', representatives: '♙', members: '☺', reports: '▤', schoolSettings: '✎', account: '⚙', schools: '❀' };

/* ---------- dialogs ---------- */
function modal(html) { const m = document.getElementById('cvModal'); m.innerHTML = '<div class="cvbox">' + html + '</div>'; m.style.display = 'flex'; }
function closeModal() { const m = document.getElementById('cvModal'); m.style.display = 'none'; m.innerHTML = ''; }
function notify(msg) {
  const m = document.getElementById('cvModal');
  if (m && m.style.display === 'flex' && m.innerHTML.trim() && !m.querySelector('.cvnote')) { // keep the form underneath: show the message on top of it
    let a = document.getElementById('cvAlert'); if (!a) { a = document.createElement('div'); a.id = 'cvAlert'; a.className = 'cvalert'; document.body.appendChild(a); }
    a.innerHTML = `<div class="cvbox" role="alertdialog" aria-modal="true"><p role="status" aria-live="polite">${esc(msg)}</p><div class="row"><button onclick="closeAlert()">OK</button></div></div>`; a.style.display = 'flex'; return;
  }
  modal(`<p class="cvnote" role="status" aria-live="polite">${esc(msg)}</p><div class="row"><button onclick="closeModal()">OK</button></div>`);
}
function closeAlert() { const a = document.getElementById('cvAlert'); if (a) { a.style.display = 'none'; a.innerHTML = ''; } }
let askFn = null;
function ask(msg, fn) { askFn = fn; modal(`<p>${esc(msg)}</p><div class="row"><button class="warn" onclick="runAsk()">${t('confirm')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`); }
function runAsk() { const f = askFn; askFn = null; closeModal(); f && f(); }
async function copyText(text, btn) { try { await navigator.clipboard.writeText(text); if (btn) btn.textContent = t('copied'); } catch (e) { notify(text); } }

/* ---------- rendering helpers ---------- */
function drawSelect(id, values, value, labels, extra = '') { return `<select id="${id}" ${extra}>${values.map(v => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(labels ? labels(v) : v)}</option>`).join('')}</select>`; }
function formInput(label, id, value = '', type = 'text', extra = '') { return `<div class="field"><label for="${id}">${esc(label)}</label><input id="${id}" type="${type}" value="${esc(value)}" ${extra}></div>`; }
function formArea(label, id, value = '') { return `<div class="field"><label for="${id}">${esc(label)}</label><textarea id="${id}">${esc(value)}</textarea></div>`; }
function formSelect(label, id, vals, value, fn, extra) { return `<div class="field"><label for="${id}">${esc(label)}</label>${drawSelect(id, vals, value, fn, extra)}</div>`; }
function viewTitle(title, desc = '', extra = '') { return `<div class="topline"><div><h1>${title}</h1><div class="sub">${desc}</div></div>${extra}</div>`; }
const brandHtml = () => `<div class="brand"><img src="icons/pathways-icon.svg" width="44" height="44" alt="" class="sprout"><span><span class="brandline">Pathways LMS</span></span></div>`;

function shouldDefer() {
  if (authState !== 'ready') return false;
  if (editing !== null || checkDirty) return true;
  const a = document.activeElement;
  return !!(a && a.closest && a.closest('main') && /INPUT|TEXTAREA|SELECT/.test(a.tagName));
}
function softRender() {
  if (DND.dragging()) { pendingRender = true; return; }
  if (shouldDefer()) { pendingRender = true; const b = document.getElementById('cvUpdates'); if (b) b.style.display = 'block'; return; }
  render();
}

// Teachers and admins load submissions only for the course (or student report) on screen, not the whole school.
let subsKey = '', subsUnsub = null, notesUnsub = null;
function stopTeacherSubs() { [subsUnsub, notesUnsub].forEach(u => { if (u) { try { u(); } catch (e) {} } }); subsUnsub = notesUnsub = null; subsKey = ''; S.exNotes = []; }
function ensureTeacherSubs() {
  if (authState !== 'ready' || !me || !canTeach()) return;
  let key = '', q = null;
  const cid = page === 'course' ? openCourse : page === 'gradebook' ? (() => { const cs = myCourses(); return gbCourse && cs.find(c => c.id === gbCourse) ? gbCourse : (cs[0] || {}).id; })() : null;
  if (cid) { key = 'c:' + cid; q = F.query(scol('submissions'), F.where('courseId', '==', cid), ...win()); }
  else if (page === 'report' && reportFor) { key = 's:' + reportFor; q = F.query(scol('submissions'), F.where('studentId', '==', reportFor), ...win()); }
  if (!q) return;
  key += '|' + fullYear;
  if (key === subsKey) return;
  stopTeacherSubs(); subsKey = key; S.subs = [];
  subsUnsub = snap(q, s => {
    S.subs = list(s);
    // Keep the follow-up list on Home exact for this course while its hand-ins are on screen.
    if (cid) { try { const c = myCourses().find(x => x.id === cid); if (c && S.students.length) fuFromExact(c, S.assignments.filter(a => a.courseId === cid), today(), G.weightsFor(c, school)); } catch (e) {} }
    softRender(); autoMarkQuizzes();
  }, onErr);
  // Exception reasons are staff-only notes, loaded for the course on screen.
  if (cid) notesUnsub = snap(F.query(scol('exceptionNotes'), F.where('courseId', '==', cid)), s => { S.exNotes = list(s); softRender(); }, e => console.warn('notes', e));
}
function render() {
  pendingRender = false;
  ensureTeacherSubs();
  if (authState === 'ready' && S.subs.length && canTeach()) autoMarkQuizzes();
  scheduleFeedSync();
  if (authState === 'ready') watchKnocks();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  const root = document.getElementById('root');
  const nextLang = lang === 'en' ? 'Français' : lang === 'fr' ? 'العربية' : 'English';
  if (authState !== 'ready') {
    // Keep what people typed when the sign-up or sign-in screen redraws (after an error, a role change, a school pick).
    const kept = {};
    AUTH_KEEP.forEach(id => { const el = document.getElementById(id); if (el && el.value) kept[id] = el.value; });
    root.innerHTML = `${demoBar()}<div class="authwrap"><div class="authcard"><div class="row space">${brandHtml()}<button class="secondary" onclick="cycleLang()">${nextLang}</button></div>${authScreen()}</div><p class="authfoot">Pathways LMS · <a href="privacy.html">${L('Privacy', 'الخصوصية', 'Confidentialité')}</a></p></div>`;
    Object.entries(kept).forEach(([id, v]) => {
      const el = document.getElementById(id); if (!el) return;
      if (el.tagName === 'SELECT') { if ([...el.options].some(o => o.value === v)) el.value = v; }
      else if (!el.value) el.value = v;
    });
    return;
  }
  if (school && school.status && school.status !== 'active' && !isOwner) {
    const dec = school.status === 'declined';
    root.innerHTML = `<div class="authwrap"><div class="authcard"><div class="row space">${brandHtml()}<button class="secondary" onclick="cycleLang()">${nextLang}</button></div>
      <h2>${dec ? '✋ ' + L('Your school account was not opened', 'لم يتم فتح حساب مدرستك', 'Le compte de l’école n’a pas été ouvert') : '⏳ ' + L('Your school account is waiting for approval', 'حساب مدرستك بانتظار الموافقة', 'Le compte de l’école attend la validation')}</h2>
      <p><b>${esc(school.name)}</b></p>
      <p>${dec ? L('Pathways LMS could not open this school account. Write to the Pathways team if you think this is a mistake.', 'لم يتمكن Pathways LMS من فتح هذا الحساب. راسلي فريق Roots إن كان هذا خطأً.', 'Écrivez à l’équipe Roots si c’est une erreur.') : L('The Pathways LMS team checks every new school before it opens. You’ll be able to add teachers and students as soon as it’s approved. This page updates by itself.', 'يراجع فريق Pathways LMS كل مدرسة جديدة قبل فتحها. ستتمكنين من إضافة المعلمين والطلاب فور الموافقة. تتحدث هذه الصفحة تلقائياً.', 'L’équipe Roots vérifie chaque école avant ouverture. Cette page se met à jour seule.')}</p>
      <p class="hint">${L('School code', 'كود المدرسة', 'Code')}: <b>${esc(school.code || '')}</b> · ${L('Teachers and families can join once the school is open.', 'يمكن للمعلمين والأهل الانضمام بعد فتح المدرسة.', 'Les membres pourront rejoindre après ouverture.')}</p>
      <div class="row"><button class="secondary" onclick="doSignOut()">${t('signOut')}</button></div></div></div>`;
    return;
  }
  if (page !== 'course' && !(page === 'report' && reportFor) && !(page === 'reportcards' && rcClass && canTeach()) && !pagesFor().includes(page)) page = pagesFor()[0];
  const locked = !(isAdmin() || isTeacher());
  if (locked) { grade = me.grade || 'All'; cls = me.class || 'All'; }
  if (page === 'course' && !openCourse) page = pagesFor()[0];
  if (adminLite() && !ADMIN_LITE_PAGES.includes(page)) widenAdmin(page);
  if (famLite() && WIDE_PAGES.includes(page)) widenFamily(page);
  const gradeSel = drawSelect('gradeSelect', ['All', ...GR()], grade, v => v === 'All' ? t('all') : v, `aria-label="${t('grade')}" onchange="setGrade(this.value)" ${locked ? 'disabled' : ''}`);
  const classSel = drawSelect('classSelect', ['All', ...CL()], cls, v => v === 'All' ? t('allClasses') : v, `aria-label="${t('class')}" onchange="setClass(this.value)" ${locked ? 'disabled' : ''}`);
  const views = { hours: hoursPage, classes: classesPage, calendar: calendarPage, inbox: inboxPage, courses: coursesPage, course: coursePage, gradebook: gradebookPage, attendance: attendancePage, news: newsPage, progress: progressPage, children: childrenPage, report: reportPage, timetable: timetablePage, recordings: recordingsPage, offices: officesPage, reportcards: reportCardsPage, home: homePage, dashboard, checklist, concerns, meetings, representatives, members, reports, schoolSettings, account, schools: schoolsPage, help: helpPage };
  const keptScroll = saveSideScroll(root);
  root.innerHTML = `${demoBar()}<a class="skiplink" href="#app" onclick="event.preventDefault();document.getElementById('app').focus()">${L('Skip to main content', 'انتقلي إلى المحتوى الرئيسي', 'Aller au contenu principal')}</a><header>${brandHtml()}<div class="headercontrols">${gradeSel}${classSel}<button class="secondary" onclick="cycleLang()">${nextLang}</button><span class="userchip">${esc(me.name || authUser.email)} · ${esc(roleLabel(me.role))}</span></div></header>
  <div class="shell"><aside><div class="small">${esc(school ? school.name : '')}</div><nav>${pagesFor().map(p => `<button class="${p === page || (p === 'courses' && page === 'course') ? 'active' : ''}" onclick="go('${p}')">${ICONS[p]} &nbsp; ${navLabel(p)}</button>`).join('')}</nav></aside>
  <div><main id="app" tabindex="-1">${isOwner && page !== 'schools' && allRequests.length ? `<div class="knockbar"><b>👪 ${allRequests.length} ${L('person(s) asked for a school that isn’t on Pathways yet', 'طلب لمدرسة ليست على Pathways بعد', 'demande(s) d’école pas encore sur Pathways')}</b><button onclick="go('schools')">${L('See', 'اعرضي', 'Voir')}</button></div>` : ''}${isOwner && page !== 'schools' && allSchools.some(x => x.status === 'pending') ? `<div class="knockbar"><b>⏳ ${allSchools.filter(x => x.status === 'pending').length} ${L('new school(s) waiting for your approval', 'مدرسة جديدة بانتظار موافقتك', 'école(s) en attente')}</b><button onclick="go('schools')">${L('Review', 'راجعي', 'Voir')}</button></div>` : ''}${knockBar()}${usageBanner()}${loadError ? `<div class="notice">${t('loadErr')}</div>` : ''}${views[page]()}</main><footer>Pathways LMS · ${esc(school ? school.name : '')} · <a href="privacy.html">${L('Privacy', 'الخصوصية', 'Confidentialité')}</a></footer></div></div>
  <div id="cvUpdates" class="updates" onclick="refreshNow()">${t('updates')}</div>`;
  restoreSideScroll(root, keptScroll);
}

/* ---------- keep sideways scroll bars where people left them ----------
   Every redraw rebuilds the page, which put the top menu (a sideways bar on phones) and other
   sideways strips back at their start. Remember how far each was scrolled, put it back, and make
   sure the menu shows the page that is open. Works the same in English and Arabic (right to left). */
const SIDE_SCROLLERS = '.roomfilters, .pweeks, .scroll';
let sideScrollPage = null;
function saveSideScroll(root) {
  const nav = root.querySelector('aside nav');
  const kept = { dir: document.documentElement.dir, page: sideScrollPage, nav: nav ? nav.scrollLeft : null, list: [] };
  root.querySelectorAll(SIDE_SCROLLERS).forEach(el => kept.list.push(el.scrollLeft));
  return kept;
}
function restoreSideScroll(root, kept) {
  const samePage = kept.page === page, sameDir = kept.dir === document.documentElement.dir;
  sideScrollPage = page;
  const nav = root.querySelector('aside nav');
  if (nav) {
    if (sameDir && kept.nav) nav.scrollLeft = kept.nav;
    const on = nav.querySelector('button.active');
    if (on && nav.scrollWidth > nav.clientWidth + 1) {
      const n = nav.getBoundingClientRect(), b = on.getBoundingClientRect(), pad = 12;
      if (b.left < n.left + pad) nav.scrollLeft += b.left - n.left - pad;
      else if (b.right > n.right - pad) nav.scrollLeft += b.right - n.right + pad;
    }
  }
  if (samePage && sameDir) {
    const els = root.querySelectorAll(SIDE_SCROLLERS);
    if (els.length === kept.list.length) els.forEach((el, i) => { if (kept.list[i]) el.scrollLeft = kept.list[i]; });
  }
}

/* ---------- auth screens ---------- */
function classPicker() {
  const g = foundSchool && foundSchool.grades && foundSchool.grades.length ? foundSchool.grades : DEFAULT_GRADES;
  const c = foundSchool && foundSchool.classes && foundSchool.classes.length ? foundSchool.classes : DEFAULT_CLASSES;
  const lbl = signupRole === 'student' ? L('Your grade and class', 'صفك وفصلك', 'Votre niveau et classe') : t('childClass');
  // Grade and class start empty, so nobody joins KG1 or class A by mistake. A class link (?g=&c=) fills them in.
  const gv = g.includes(preGrade) ? preGrade : g.length === 1 ? g[0] : '', cv = c.includes(preClass) ? preClass : c.length === 1 ? c[0] : '';
  return `<div class="field"><span class="flabel" id="aGcLbl">${lbl}</span><div class="formgrid" role="group" aria-labelledby="aGcLbl">${drawSelect('aGrade', ['', ...g], gv, v => v || `${t('grade')}: ${L('choose…', 'اختر…', 'choisir…')}`, `aria-label="${esc(t('grade'))}"`)}${drawSelect('aClass', ['', ...c], cv, v => v || `${t('class')}: ${L('choose…', 'اختر…', 'choisir…')}`, `aria-label="${esc(t('class'))}"`)}</div>${signupRole === 'parent' ? `<span class="hint">${t('childHint')}</span>` : ''}</div>`;
}
function schoolChoice(withAccount) {
  const tabs = `<div class="tabs"><button class="${signupKind === 'join' ? 'active' : ''}" onclick="setKind('join')">${t('joinSchool')}</button><button class="${signupKind === 'new' ? 'active' : ''}" onclick="setKind('new')">${t('newSchool')}</button></div>`;
  const userOk = withAccount && signupKind === 'join' && foundSchool && signupRole === 'student';
  if (!userOk) useUsername = false;
  const idField = useUsername
    ? formInput(L('Choose a username', 'اختر اسم مستخدم', 'Choisissez un identifiant'), 'aUser', '', 'text', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="30"')
      + `<p class="hint">${L('Letters and numbers, like sara2015. Write your username and password down and keep them safe: without an email, a forgotten password can’t be sent to you.', 'حروف وأرقام، مثل sara2015. اكتب اسم المستخدم وكلمة المرور واحفظهما: بدون بريد إلكتروني لا يمكن إرسال كلمة مرور منسية إليك.', 'Lettres et chiffres, comme sara2015. Notez votre identifiant et votre mot de passe : sans e-mail, un mot de passe oublié ne peut pas vous être envoyé.')}</p>`
    : formInput(t('email'), 'aEmail', '', 'email', 'autocomplete="email"');
  const idSwitch = userOk ? `<p class="hint"><a href="#" onclick="setUseUsername(${useUsername ? 'false' : 'true'});return false">${useUsername ? L('I have an email — use it instead', 'لدي بريد إلكتروني — استخدمه', 'J’ai un e-mail — l’utiliser') : L('No email of your own? Sign up with a username', 'ليس لديك بريد إلكتروني؟ سجّل باسم مستخدم', 'Pas d’e-mail ? Inscrivez-vous avec un identifiant')}</a></p>` : '';
  const acct = withAccount ? `${idField}${idSwitch}${formInput(t('password'), 'aPass', '', 'password', 'autocomplete="new-password" minlength="6"')}${lang === 'ar' ? `<div class="field"><label>${arAddr('كيف تحبّين أن يخاطبك التطبيق؟')}</label>${addrPicker(false)}</div>` : ''}` : '';
  if (signupKind === 'ask') return tabs + askScreen(withAccount, acct);
  if (signupKind === 'new') return tabs + `<div class="field"><label>${L('This is a…', 'هذه…', 'Il s’agit d’…')}</label><div class="tabs"><button type="button" class="${signupInst !== 'university' ? 'active' : ''}" onclick="setInst('school')">🏫 ${L0('School', 'مدرسة', 'Une école')}</button><button type="button" class="${signupInst === 'university' ? 'active' : ''}" onclick="setInst('university')">🎓 ${L0('University', 'جامعة', 'Une université')}</button></div></div>` + formInput(t('fullName'), 'aName', (authUser && authUser.displayName) || '', 'text', 'autocomplete="name"') + acct
    + `<div class="field"><label for="aCountry">${L('Country', 'الدولة', 'Pays')}</label>${drawSelect('aCountry', countryOptions(), joinCountry, c => c ? countryName(c) : L('Choose your country…', 'اختاري دولتك…', 'Choisissez votre pays…'), 'onchange="setRegCountry(this.value)"')}</div>`
    + `<div class="field"><label for="aCity">${L('City', 'المدينة', 'Ville')}</label><input id="aCity" maxlength="80" autocomplete="off" value="${esc(preCity)}" placeholder="${L('Type or pick your city', 'اكتبي أو اختاري مدينتك', 'Tapez ou choisissez votre ville')}" oninput="citySearchInput(this.value)" onfocus="citySearchInput(this.value)"><div id="cityResults" class="sresults"></div></div>`
    + `<div class="field"><label for="aSchool">${t('schoolName')}</label><input id="aSchool" maxlength="120" autocomplete="off" value="${esc(preName)}" placeholder="${L('Type the first letters — we search for your school', 'اكتبي أول الحروف — سنبحث عن مدرستك', 'Tapez les premières lettres — nous cherchons votre école')}" oninput="schoolSearchInput(this.value)"><div id="schoolResults" class="sresults"></div></div>`
    + `<div class="field"><label for="aContact">${L('About your school (for the Pathways team)', 'عن مدرستك (لفريق Pathways)', 'Votre école (pour l’équipe Roots)')}</label><input id="aContact" maxlength="300" placeholder="${L('Your role, number of students, a phone or website', 'دورك، عدد الطلاب، هاتف أو موقع', 'Rôle, nombre d’élèves, téléphone ou site')}"></div>`
    + `<p class="hint">${t('newSchoolHint')} ${L('The Pathways LMS team approves every new school before its account opens.', 'يوافق فريق Pathways LMS على كل مدرسة جديدة قبل فتح حسابها.', 'L’équipe Roots valide chaque nouvelle école avant ouverture.')}</p>`
    + `<button style="width:100%" onclick="${withAccount ? 'doSignUp()' : 'completeProfile()'}">${withAccount ? t('signUp') : t('save')}</button>`;
  if (!foundSchool) {
    const codeBox = `<div class="field"><label for="aCode">${t('schoolCode')}</label><input id="aCode" value="${esc(joinCode)}" maxlength="8" style="text-transform:uppercase;letter-spacing:3px;font-weight:700" autocomplete="off"><span class="hint">${t('codeHint')}</span></div>
    <button style="width:100%" onclick="findSchool()">${t('findSchool')}</button>`;
    if (joinCode || showCodeBox) return tabs + codeBox + `<p><a href="#" onclick="setCodeBox(false);return false">← ${L('Find my school by country', 'ابحثي عن مدرستي حسب الدولة', 'Trouver mon école par pays')}</a></p>`;
    const list = !joinCountry ? '' : `<div class="field"><label for="aCity">${L('City', 'المدينة', 'Ville')}</label><input id="aCity" maxlength="80" autocomplete="off" value="${esc(preCity)}" placeholder="${L('Type or pick your city', 'اكتبي أو اختاري مدينتك', 'Tapez ou choisissez votre ville')}" oninput="citySearchInput(this.value)" onfocus="citySearchInput(this.value)"><div id="cityResults" class="sresults"></div></div>` + `<div class="field"><label for="schoolSearch">${L('Your school', 'مدرستك', 'Votre école')}</label><input id="schoolSearch" autocomplete="off" value="${esc(preName)}" placeholder="${L('School name or school code', 'اسم المدرسة أو كودها', 'Nom ou code de l’école')}" oninput="schoolSearchInput(this.value)"><div id="schoolResults" class="sresults">${dirSchools === null ? `<p class="hint">${t('loading')}</p>` : renderSchoolResults(preName, [])}</div></div>`;
    return tabs + `<div class="field"><label for="aCountry">${L('Country', 'الدولة', 'Pays')}</label>${drawSelect('aCountry', countryOptions(), joinCountry, c => c ? countryName(c) : L('Choose your country…', 'اختاري دولتك…', 'Choisissez votre pays…'), 'onchange="setJoinCountry(this.value)"')}</div>`
      + list + (joinCountry ? `<button type="button" class="secondary" style="width:100%" onclick="askFromJoin(-1)">＋ ${L('My school isn’t here', 'مدرستي غير موجودة هنا', 'Mon école n’est pas là')}</button>` : '') + `<p><a href="#" onclick="setCodeBox(true);return false">${L('Have a school code instead?', 'لديكِ كود المدرسة؟', "Vous avez un code d'école ?")}</a></p>`;
  }
  if (uniMode() && signupRole === 'parent') signupRole = 'student';
  const roleSel = `<div class="field"><label for="aRole">${L('I am a…', 'أنا…', 'Je suis…')}</label>${drawSelect('aRole', uniMode() ? ['student', 'teacher'] : ['parent', 'student', 'teacher'], signupRole, roleLabel, 'onchange="setSignupRole(this.value)"')}</div>`;
  return tabs + `<div class="schoolfound">✓ ${esc(foundSchool.name)} <a href="#" onclick="clearSchool();return false">${t('edit')}</a></div>`
    + roleSel + formInput(t('fullName'), 'aName', (authUser && authUser.displayName) || '', 'text', 'autocomplete="name"') + acct + (signupRole === 'teacher' ? `<p class="hint">${L('The school admin will approve your teacher account.', 'ستوافق إدارة المدرسة على حساب المعلم.', 'La direction approuvera votre compte enseignant.')}</p>` : classPicker())
    + `<button style="width:100%" onclick="${withAccount ? 'doSignUp()' : 'completeProfile()'}">${withAccount ? t('signUp') : t('save')}</button>`;
}
function authScreen() {
  if (authState === 'config') return `<div class="notice">${t('notConfigured')}</div>`;
  if (authState === 'loading') return `<p class="muted">${t('loading')}</p>`;
  const msg = flash ? `<div class="notice">${esc(flash)}</div>` : '';
  if (authState === 'signedOut') {
    if (authMode === 'signup') return `<h2>${t('signUp')}</h2>${msg}${SSO.google || SSO.microsoft ? `<p class="hint">${L('Staff and older students can create their account with Google or Microsoft, then choose their school.', 'يمكن للمعلمين والطلاب الأكبر سناً إنشاء الحساب بحساب Google أو Microsoft ثم اختيار المدرسة.', 'Le personnel et les élèves plus âgés peuvent utiliser Google ou Microsoft, puis choisir leur école.')}</p>${ssoButtons()}` : ''}${schoolChoice(true)}<p><a href="#" onclick="setAuthMode('signin');return false">${t('haveAccount')}</a></p>`;
    return `<h2>${t('signIn')}</h2>${SPACE ? `<p class="notice">🏫 ${esc(CFG.spaceName || SPACE)} · <a href="?s=">${L('Not your school?', 'ليست مدرستك؟', 'Pas votre école ?')}</a></p>` : ''}${msg}${ssoButtons()}
      ${formInput(L('Email or student username', 'البريد الإلكتروني أو اسم مستخدم الطالب', 'E-mail ou identifiant élève'), 'aEmail', '', 'text', 'autocomplete="username" autocapitalize="none" spellcheck="false"')}
      ${formInput(t('password'), 'aPass', '', 'password', 'autocomplete="current-password" onkeydown="if(event.key===\'Enter\')doSignIn()"')}
      <button style="width:100%" onclick="doSignIn()">${t('signIn')}</button>
      <p class="row space"><a href="#" onclick="doReset();return false">${t('forgot')}</a><a href="#" onclick="setAuthMode('signup');return false">${t('needAccount')}</a></p>`;
  }
  if (authState === 'unverified') return `<h2>${t('verifyTitle')}</h2>${msg}<p>${t('verifyText')} <b>${esc(authUser.email)}</b>.</p>
      <div class="row"><button onclick="checkVerified()">${t('iVerified')}</button><button class="secondary" onclick="resendVerify()">${t('resend')}</button></div>
      <p class="hint">${L('A student who can’t open this email can sign out and create a new student account with a username instead.', 'الطالب الذي لا يستطيع فتح هذا البريد يمكنه تسجيل الخروج وإنشاء حساب طالب جديد باسم مستخدم.', 'Un élève qui ne peut pas ouvrir cet e-mail peut se déconnecter et créer un compte élève avec un identifiant.')}</p>
      <p><a href="#" onclick="doSignOut();return false">${t('signOut')}</a></p>`;
  if (authState === 'noProfile') { loadMyReq(); return `<h2>${t('signUp')}</h2>${msg}${reqCard()}${schoolChoice(false)}<p><a href="#" onclick="doSignOut();return false">${t('signOut')}</a></p>`; }
  if (authState === 'pending') return `<h2>${t('pendingTitle')}</h2><p>${t('pendingText')}</p><p class="hint">${esc(school ? school.name : '')} · ${esc(me && me.grade)} · ${esc(me && me.class)}</p><button class="secondary" onclick="doSignOut()">${t('signOut')}</button>`;
  return '';
}
/* ---------- "My school isn't here" ---------- */
// The school's admin registers it (it waits for the Pathways owner's approval). Anyone else gets a working account now,
// and the Pathways team sees which school they asked for; when the school joins, they find it and the school approves them.
function askScreen(withAccount, acct) {
  const nm = preName.trim();
  const head = `<p><a href="#" onclick="setKind('join');return false">← ${L('Search again', 'ابحثي مرة أخرى', 'Chercher à nouveau')}</a></p>
    <h3>${nm ? L(`“${esc(nm)}” isn’t on Pathways yet`, `«${esc(nm)}» ليست على Pathways بعد`, `« ${esc(nm)} » n’est pas encore sur Pathways`) : L('Your school isn’t on Pathways yet', 'مدرستك ليست على Pathways بعد', 'Votre école n’est pas encore sur Pathways')}</h3>
    <p>${L('What do you do at this school?', 'ما دورك في هذه المدرسة؟', 'Quel est votre rôle dans cette école ?')}</p>
    <div class="askwho" style="display:grid;gap:10px;margin-bottom:14px">
      <button type="button" class="secondary" style="width:100%;text-align:start" onclick="setKind('new')">🏫 <b>${L('I run this school', 'أنا من إدارة المدرسة', 'Je dirige cette école')}</b><br><span class="hint" style="color:inherit;opacity:.92">${L('Head, owner or school office: register the school. The Pathways team approves it, then you add teachers and families.', 'المديرة أو المالكة أو مكتب المدرسة: سجّلي المدرسة. يوافق فريق Pathways عليها، ثم تضيفين المعلمين والأهل.', 'Direction ou secrétariat : inscrivez l’école. L’équipe Pathways la valide, puis vous ajoutez enseignants et familles.')}</span></button>
      <button type="button" class="${askWho === 'member' ? '' : 'secondary'}" style="width:100%;text-align:start" onclick="setAskWho('member')">👪 <b>${L('I’m a parent, student or teacher', 'أنا ولية أمر أو طالبة أو معلمة', 'Je suis parent, élève ou enseignant')}</b><br><span class="hint" style="color:inherit;opacity:.92">${L('Make your account now and tell us your school. You join it as soon as it’s on Pathways.', 'أنشئي حسابك الآن وأخبرينا باسم مدرستك. تنضمين إليها فور وصولها إلى Pathways.', 'Créez votre compte maintenant et indiquez votre école. Vous la rejoignez dès qu’elle est sur Pathways.')}</span></button>
    </div>`;
  if (askWho !== 'member') return head;
  return head + `<div class="field"><label for="aReqSchool">${L('Your school’s name', 'اسم مدرستك', 'Nom de votre école')}</label><input id="aReqSchool" maxlength="120" value="${esc(nm)}"></div>`
    + `<div class="field"><label for="aCity">${L('City', 'المدينة', 'Ville')}</label><input id="aCity" maxlength="80" autocomplete="off" value="${esc(preCity)}" placeholder="${L('Type or pick your city', 'اكتبي أو اختاري مدينتك', 'Tapez ou choisissez votre ville')}" oninput="citySearchInput(this.value)" onfocus="citySearchInput(this.value)"><div id="cityResults" class="sresults"></div></div>`
    + `<div class="field"><label for="aRole">${L('I am a…', 'أنا…', 'Je suis…')}</label>${drawSelect('aRole', ['parent', 'student', 'teacher'], ['parent', 'student', 'teacher'].includes(signupRole) ? signupRole : 'parent', roleLabel)}</div>`
    + formInput(t('fullName'), 'aName', (authUser && authUser.displayName) || '', 'text', 'autocomplete="name"') + acct
    + `<p class="hint">${L('Your account is ready straight away. We pass your school’s name to the Pathways team. When your school joins, sign in, find it in the search (or type the code your school gives you), and the school approves you.', 'حسابك جاهز فوراً. نرسل اسم مدرستك إلى فريق Pathways. عندما تنضم مدرستك، سجّلي الدخول وابحثي عنها (أو اكتبي الكود الذي تعطيكِ إياه المدرسة)، وتوافق المدرسة على حسابك.', 'Votre compte est prêt tout de suite. Nous transmettons le nom de votre école à l’équipe Pathways. Quand votre école rejoint Pathways, connectez-vous, cherchez-la (ou tapez son code) et l’école vous approuve.')}</p>`
    + `<button style="width:100%" onclick="${withAccount ? 'doSignUp()' : 'completeProfile()'}">${withAccount ? L('Create my account', 'أنشئي حسابي', 'Créer mon compte') : L('Tell the Pathways team', 'أخبري فريق Pathways', 'Prévenir l’équipe Pathways')}</button>`;
}
let askWho = '';
function setAskWho(w) { askWho = w; flash = ''; render(); }
function loadMyReq() {
  if (myReq !== undefined || !authUser) return;
  myReq = null;
  F.getDoc(F.doc(fb.fs, 'schoolRequests', authUser.uid)).then(d => { myReq = d.exists() ? d.data() : false; if (myReq) render(); }).catch(() => { myReq = false; });
}
function reqCard() {
  if (!myReq || signupKind !== 'join' || foundSchool) return '';
  return `<div class="notice reqcard">⏳ ${L(`<b>${esc(myReq.school)}</b> isn’t on Pathways yet. We’ve told the Pathways team. When your school joins, find it below, or type the code your school gives you.`, `<b>${esc(myReq.school)}</b> ليست على Pathways بعد. أخبرنا فريق Pathways. عندما تنضم مدرستك ابحثي عنها بالأسفل، أو اكتبي الكود الذي تعطيكِ إياه المدرسة.`, `<b>${esc(myReq.school)}</b> n’est pas encore sur Pathways. Nous avons prévenu l’équipe Pathways. Quand votre école la rejoint, cherchez-la ci-dessous ou tapez son code.`)}
    <div class="row" style="margin-top:10px"><button class="secondary" onclick="shareReq()">${L('Send your school a note', 'أرسلي رسالة لمدرستك', 'Écrire à votre école')}</button><button class="secondary" onclick="cancelReq()">${L('Cancel this request', 'إلغاء الطلب', 'Annuler la demande')}</button></div></div>`;
}
function reqNote() {
  const n = myReq ? myReq.school : '', link = 'https://app.pathwayslearn.com/?new=1&n=' + encodeURIComponent(n);
  return L(`Hello, I’d like ${n} to use Pathways LMS for lessons, homework and messages with families. The school can register here: ${link} The Pathways team checks every new school before it opens.`,
    `السلام عليكم، أتمنى أن تستخدم ${n} منصة Pathways LMS للدروس والواجبات والتواصل مع الأهل. يمكن للمدرسة التسجيل من هنا: ${link} يراجع فريق Pathways كل مدرسة جديدة قبل فتحها.`,
    `Bonjour, j’aimerais que ${n} utilise Pathways LMS pour les cours, les devoirs et les messages aux familles. L’école peut s’inscrire ici : ${link} L’équipe Pathways vérifie chaque nouvelle école avant l’ouverture.`);
}
async function shareReq() {
  const text = reqNote();
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  modal(`<h3>${L('A note for your school', 'رسالة لمدرستك', 'Un mot pour votre école')}</h3><p class="hint">${L('Copy it and send it to the school by WhatsApp or email.', 'انسخيها وأرسليها للمدرسة عبر واتساب أو البريد.', 'Copiez-le et envoyez-le à l’école par WhatsApp ou e-mail.')}</p><textarea id="reqNoteTxt" readonly style="width:100%;min-height:140px">${esc(text)}</textarea><div class="row"><button onclick="copyText(document.getElementById('reqNoteTxt').value,this)">${t('copy')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function cancelReq() {
  ask(L('Cancel your request for this school? Your account stays, and you can still join any school on Pathways.', 'إلغاء طلبك لهذه المدرسة؟ يبقى حسابك، ويمكنك الانضمام لأي مدرسة على Pathways.', 'Annuler la demande ? Votre compte reste.'),
    async () => { try { await F.deleteDoc(F.doc(fb.fs, 'schoolRequests', authUser.uid)); } catch (e) {} myReq = false; render(); });
}
function setKind(k) { if (k === 'join' && signupKind !== 'ask') { preName = ''; } signupKind = k; flash = ''; extResults = []; codeHit = null; render(); }
function setCodeBox(v) { showCodeBox = v; if (!v) joinCode = ''; flash = ''; render(); }
async function setJoinCountry(c) {
  joinCountry = c; dirPick = ''; dirSchools = null; preCity = ''; cityLL = null; render(); if (!c) return; countryBox(c);
  await loadDir(c);
  const box = document.getElementById('schoolResults');
  if (box) { const v = val('schoolSearch'); box.innerHTML = renderSchoolResults(v, extResults); } else render();
}
// The schools open on Pathways in a country, and the ones that never set a country (they show only when searched by name).
async function loadDir(c) {
  dirSchools = null;
  try { const s = await F.getDocs(F.query(F.collection(fb.fs, 'directory'), F.where('country', 'in', [c, '']))); if (joinCountry !== c) return; dirSchools = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => String(a.name).localeCompare(String(b.name))); }
  catch (e) { if (joinCountry === c) dirSchools = []; }
}
function pickDir(id) { const s = (dirSchools || []).find(x => x.id === id); if (!s) return; dirPick = id; foundSchool = { schoolId: s.id, name: s.name, grades: s.grades, classes: s.classes, kind: s.kind || 'school' }; flash = ''; render(); }
/* ---------- live school search (OpenStreetMap via Photon + Wikidata) ---------- */
let bboxCache = {}, searchTimer = null, searchSeq = 0, extResults = [], preName = preNew ? String(params.get('n') || '').slice(0, 120) : '', preCity = '', cityLL = null, cityTimer = null, citySeq = 0, cityRes = [];
const MAIN_CITIES = { EG: ['Cairo', 'Giza', 'Alexandria', 'New Cairo', 'Maadi', 'Nasr City', 'Heliopolis', 'Zamalek', 'Mohandessin', 'Dokki', '6th of October', 'Sheikh Zayed', 'El Rehab', 'Madinaty', 'El Shorouk', 'Obour', 'Mansoura', 'Tanta', 'Zagazig', 'Ismailia', 'Port Said', 'Suez', 'Assiut', 'Minya', 'Sohag', 'Luxor', 'Aswan', 'Hurghada', 'Damietta', 'Fayoum', 'Beni Suef'],
  SA: ['Riyadh', 'Jeddah', 'Mecca', 'Medina', 'Dammam', 'Khobar', 'Dhahran', 'Taif', 'Tabuk', 'Abha'], AE: ['Dubai', 'Abu Dhabi', 'Sharjah', 'Ajman', 'Al Ain', 'Ras Al Khaimah', 'Fujairah'],
  KW: ['Kuwait City', 'Hawalli', 'Salmiya', 'Farwaniya', 'Jahra', 'Ahmadi'], QA: ['Doha', 'Al Rayyan', 'Al Wakrah', 'Lusail'], BH: ['Manama', 'Muharraq', 'Riffa', 'Isa Town'], OM: ['Muscat', 'Salalah', 'Sohar', 'Nizwa'],
  JO: ['Amman', 'Zarqa', 'Irbid', 'Aqaba'], GB: ['London', 'Birmingham', 'Manchester', 'Leeds', 'Glasgow', 'Bradford', 'Leicester', 'Luton'], US: ['New York', 'Los Angeles', 'Chicago', 'Houston', 'Dallas', 'Detroit', 'Dearborn', 'Atlanta', 'Washington'],
  CA: ['Toronto', 'Mississauga', 'Montreal', 'Ottawa', 'Calgary', 'Edmonton', 'Vancouver'], MY: ['Kuala Lumpur', 'Selangor', 'Penang', 'Johor Bahru'], TR: ['Istanbul', 'Ankara', 'Izmir', 'Bursa'] };
function citySearchInput(v) {
  const box = document.getElementById('cityResults'); if (!box) return;
  if (!joinCountry) { box.innerHTML = `<p class="hint">${L('Choose your country first.', 'اختاري الدولة أولاً.', "Choisissez d'abord le pays.")}</p>`; return; }
  cityLL = null;
  const q = v.trim().toLowerCase();
  const main = (MAIN_CITIES[joinCountry] || []).filter(c => !q || c.toLowerCase().includes(q)).slice(0, 14);
  const draw = list => { cityRes = list; box.innerHTML = list.length ? `<div class="chips">${list.map((c, i) => `<button type="button" class="chip" onclick="pickCity(${i})">${esc(c.n)}</button>`).join('')}</div>` : (q.length >= 2 ? `<p class="hint">${L('Keep typing — or just leave the city as typed.', 'أكملي الكتابة — أو اتركي المدينة كما كتبتِها.', 'Continuez ou laissez tel quel.')}</p>` : ''); };
  draw(main.map(n => ({ n })));
  clearTimeout(cityTimer); if (q.length < 2) return;
  const seq = ++citySeq, c = joinCountry;
  cityTimer = setTimeout(async () => {
    try {
      const box2 = await countryBox(c);
      const j = await (await fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(v.trim()) + '&limit=40' + (box2 ? '&bbox=' + box2 : '') + '&osm_tag=place:city&osm_tag=place:town&osm_tag=place:suburb&osm_tag=place:village&osm_tag=place:quarter&osm_tag=place:neighbourhood')).json();
      if (seq !== citySeq) return;
      const seen = new Set(main.map(x => x.toLowerCase())), out = main.map(n => ({ n }));
      (j.features || []).filter(f => f.properties.countrycode === c && f.properties.name).forEach(f => { const n = f.properties.name, k = n.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push({ n, ll: f.geometry && f.geometry.coordinates }); });
      draw(out.slice(0, 14));
    } catch (e) {}
  }, 350);
}
function pickCity(i) { const x = cityRes[i]; if (!x) return; const el = document.getElementById('aCity'); if (el) el.value = x.n; preCity = x.n; cityLL = x.ll || null; const box = document.getElementById('cityResults'); if (box) box.innerHTML = ''; const s = document.getElementById('aSchool') || document.getElementById('schoolSearch'); if (s) { s.focus(); if (s.value.trim().length >= 3) schoolSearchInput(s.value); } }
function askFromJoin(i) { const x = i >= 0 ? extResults[i] : null; preName = x ? x.n : (val('schoolSearch') || '').trim(); preCity = (x && x.c) || val('aCity') || preCity; signupKind = 'ask'; flash = ''; extResults = []; codeHit = null; render(); }
function joinListed(id) { signupKind = 'join'; preName = ''; pickDir(id); }
function pickCode() { if (!codeHit) return; foundSchool = { ...codeHit }; joinCode = codeHit.code; codeHit = null; flash = ''; render(); }
function setRegCountry(c) { joinCountry = c; extResults = []; preCity = ''; cityLL = null; const ci = document.getElementById('aCity'); if (ci) ci.value = ''; const cr = document.getElementById('cityResults'); if (cr) cr.innerHTML = ''; const box = document.getElementById('schoolResults'); if (box) box.innerHTML = ''; if (c) { countryBox(c); loadDir(c); } const v = val('aSchool'); if (c && v.trim().length >= 3) schoolSearchInput(v); }
async function countryBox(c) {
  if (bboxCache[c] !== undefined) return bboxCache[c];
  try { const s = localStorage.getItem('roots-bbox-' + c); if (s) return (bboxCache[c] = s); } catch (e) {}
  try {
    const j = await (await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&featureType=country&countrycodes=' + c.toLowerCase() + '&q=' + encodeURIComponent(countryName(c)))).json();
    const b = j && j[0] ? j[0].boundingbox.map(Number) : null;
    bboxCache[c] = b ? [b[2], b[0], b[3], b[1]].join(',') : '';
    try { localStorage.setItem('roots-bbox-' + c, bboxCache[c]); } catch (e) {}
  } catch (e) { bboxCache[c] = ''; }
  return bboxCache[c];
}
async function searchOutside(q, c) {
  const box = await countryBox(c), out = [], seen = new Set();
  const enName = (() => { try { return new Intl.DisplayNames(['en'], { type: 'region' }).of(c) || ''; } catch (e) { return ''; } })().toLowerCase();
  const add = (n, city, src) => { n = String(n || '').trim(); const k = n.toLowerCase(); if (!n || seen.has(k)) return; seen.add(k); out.push({ n: n.slice(0, 120), c: String(city || '').slice(0, 80), src }); };
  const [ph, wd] = await Promise.allSettled([
    fetch('https://photon.komoot.io/api/?q=' + encodeURIComponent(q) + '&limit=20' + (box ? '&bbox=' + box : '') + (cityLL ? '&lat=' + cityLL[1] + '&lon=' + cityLL[0] : '') + '&osm_tag=amenity:school&osm_tag=amenity:kindergarten&osm_tag=amenity:college').then(r => r.json()),
    fetch('https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&origin=*&type=item&limit=15&language=' + (lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr' : 'en') + '&uselang=en&search=' + encodeURIComponent(q)).then(r => r.json())
  ]);
  if (ph.status === 'fulfilled' && ph.value && ph.value.features) ph.value.features.filter(f => f.properties.countrycode === c && f.properties.name).forEach(f => add(f.properties.name, f.properties.city || f.properties.county || f.properties.state, 'OpenStreetMap'));
  if (wd.status === 'fulfilled' && wd.value && wd.value.search) wd.value.search.filter(x => { const d = String(x.description || '').toLowerCase(); return /school|academy|college|lycée|lycee|école|madrasa|مدرسة/.test(d) && enName && d.includes(enName); }).forEach(x => { const m = String(x.description || '').match(/ in ([^,]+),/); add(x.label, m ? m[1].trim() : '', 'Wikidata'); });
  const cty = (val('aCity') || '').trim().toLowerCase();
  if (cty) out.sort((a, b) => (String(b.c).toLowerCase().includes(cty) ? 1 : 0) - (String(a.c).toLowerCase().includes(cty) ? 1 : 0));
  return out.slice(0, 12);
}
function renderSchoolResults(q, ext) {
  const ql = q.trim();
  const joining = signupKind === 'join';
  const city = val('aCity') || preCity;
  const pool = (dirSchools || []).filter(s => ql || s.country === joinCountry);
  const code = codeHit && codeHit.q === ql.toUpperCase() ? codeHit : null;
  const mine = (ql ? SS.findSchools(ql, pool, city) : pool.slice(0, 20)).filter(s => !code || s.id !== code.schoolId);
  const onPathways = s => s.accredited ? L('Roots-accredited', 'معتمدة من Roots', 'Accréditée Roots') : L('On Pathways', 'على Pathways', 'Sur Pathways');
  const listed = new Set(pool.map(s => SS.tokens(s.name).join('')));
  const others = ext.filter(x => !listed.has(SS.tokens(x.n).join('')));
  let html = '';
  if (joining) {
    if (code) html += `<button type="button" class="sitem" onclick="pickCode()"><b>✓ ${esc(code.name)}</b><span class="stag">${L('School code', 'كود المدرسة', 'Code de l’école')} ${esc(code.code)}</span></button>`;
    html += mine.map(s => `<button type="button" class="sitem" onclick="pickDir('${esc(s.id)}')"><b>✓ ${esc(s.name)}</b>${s.city ? ` <span class="muted">— ${esc(s.city)}</span>` : ''}<span class="stag">${onPathways(s)}</span></button>`).join('');
    html += others.map(x => `<button type="button" class="sitem" onclick="askFromJoin(${ext.indexOf(x)})">${esc(x.n)}${x.c ? ` <span class="muted">— ${esc(x.c)}</span>` : ''}<span class="stag grey">${L('not on Pathways yet', 'ليست على Pathways بعد', 'pas encore sur Pathways')}</span></button>`).join('');
    if (!mine.length && !others.length && !code) html += `<p class="hint">${!ql && !pool.length ? L('No schools from this country are on Pathways yet. Type your school’s name to search.', 'لا توجد مدارس من هذه الدولة على Pathways بعد. اكتبي اسم مدرستك للبحث.', 'Aucune école de ce pays sur Pathways pour l’instant. Tapez le nom de votre école.') : ql.length < 3 ? '' : L(`We can’t find “${esc(ql)}” on Pathways yet. Check the spelling, or try the name in English or Arabic. If your school isn’t on Pathways, tap “My school isn’t here” below.`, `لم نجد «${esc(ql)}» على Pathways بعد. تأكدي من الإملاء أو جرّبي الاسم بالعربية أو الإنجليزية. إن لم تكن مدرستك على Pathways فاضغطي «مدرستي غير موجودة هنا» بالأسفل.`, `Nous ne trouvons pas « ${esc(ql)} » sur Pathways. Vérifiez l’orthographe ou essayez le nom en anglais ou en arabe. Sinon, touchez « Mon école n’est pas là » ci-dessous.`)}</p>`;
    if (others.length) html += `<p class="hint">${L('Schools marked “not on Pathways yet” come from map data. Tap yours to tell us about it.', 'المدارس المكتوب عليها «ليست على Pathways بعد» من بيانات الخرائط. اضغطي على مدرستك لتخبرينا بها.', 'Les écoles « pas encore sur Pathways » viennent des cartes. Touchez la vôtre pour nous la signaler.')}</p>`;
  } else {
    // Registering: a school already on Pathways is joined, not registered twice.
    const dup = ql.length >= 3 ? SS.findSchools(ql, dirSchools || [], city, 3) : [];
    if (dup.length) html += `<p class="hint">${L('Already on Pathways? Join it instead:', 'موجودة على Pathways؟ انضمي إليها بدلاً من ذلك:', 'Déjà sur Pathways ? Rejoignez-la :')}</p>` + dup.map(s => `<button type="button" class="sitem" onclick="joinListed('${esc(s.id)}')"><b>✓ ${esc(s.name)}</b>${s.city ? ` <span class="muted">— ${esc(s.city)}</span>` : ''}<span class="stag">${L('join', 'انضمام', 'rejoindre')}</span></button>`).join('');
    html += others.map(x => `<button type="button" class="sitem" onclick="pickExternal(${ext.indexOf(x)})"><b>${esc(x.n)}</b>${x.c ? ` <span class="muted">— ${esc(x.c)}</span>` : ''}</button>`).join('');
    if (ql.length >= 3 && !others.length && !dup.length) html += `<p class="hint">${L('Not found in the map data — that’s fine, just type your school’s full name.', 'غير موجودة في بيانات الخرائط — لا بأس، اكتبي الاسم كاملاً.', 'Introuvable — tapez simplement le nom complet.')}</p>`;
  }
  if (ext.length) html += `<p class="attrib">${L('Search data', 'بيانات البحث', 'Données')}: © OpenStreetMap contributors · Wikidata</p>`;
  return html;
}
function schoolSearchInput(v) {
  const box = document.getElementById('schoolResults'); if (!box) return;
  if (!joinCountry) { box.innerHTML = `<p class="hint">${L('Choose your country first.', 'اختاري الدولة أولاً.', "Choisissez d'abord le pays.")}</p>`; return; }
  extResults = [];
  box.innerHTML = renderSchoolResults(v, []);
  clearTimeout(searchTimer);
  if (v.trim().length < 3) return;
  const seq = ++searchSeq, c = joinCountry;
  searchTimer = setTimeout(async () => {
    box.insertAdjacentHTML('beforeend', `<p class="hint" id="searching">${L('Searching…', 'جارٍ البحث…', 'Recherche…')}</p>`);
    // A school code typed in the search box finds its school too (one look-up, only for code-shaped text).
    const code = signupKind === 'join' && SS.looksLikeCode(v) ? v.trim().toUpperCase() : '';
    const [ext, hit] = await Promise.all([
      searchOutside(v.trim(), c).catch(() => []),
      code ? F.getDoc(F.doc(fb.fs, 'schoolCodes', code)).then(d => d.exists() ? { q: code, code, ...d.data() } : null).catch(() => null) : null
    ]);
    if (seq !== searchSeq) return;
    extResults = ext; codeHit = hit;
    const b2 = document.getElementById('schoolResults'); if (b2) b2.innerHTML = renderSchoolResults(v, ext);
  }, 400);
}
function pickExternal(i) {
  const x = extResults[i]; if (!x) return;
  const n = document.getElementById('aSchool'), c = document.getElementById('aCity');
  if (n) n.value = x.n; if (c && x.c) c.value = x.c;
  const box = document.getElementById('schoolResults'); if (box) box.innerHTML = `<p class="hint">✓ ${esc(x.n)}</p>`;
}
function clearSchool() { foundSchool = null; dirPick = ''; render(); }
async function findSchool() {
  const code = val('aCode').toUpperCase().replace(/[^A-Z0-9]/g, '');
  joinCode = code;
  if (code.length < 4) { flash = t('codeNotFound'); return render(); }
  try {
    const s = await F.getDoc(F.doc(fb.fs, 'schoolCodes', code));
    if (!s.exists()) { flash = t('codeNotFound'); foundSchool = null; }
    else { foundSchool = { code, ...s.data() }; flash = ''; }
  } catch (e) { flash = t('codeNotFound'); }
  render();
}

function authError(e) {
  const c = (e && e.code) || '';
  if (c.includes('invalid-credential') || c.includes('wrong-password') || c.includes('user-not-found')) return L('Email or password is incorrect.', 'البريد أو كلمة المرور غير صحيحة.', 'E-mail ou mot de passe incorrect.');
  if (c.includes('email-already-in-use')) return L('An account with this email already exists. Sign in instead.', 'يوجد حساب بهذا البريد. سجّلي الدخول.', 'Un compte existe déjà avec cet e-mail.');
  if (c.includes('weak-password')) return L('Password must be at least 6 characters.', 'كلمة المرور 6 أحرف على الأقل.', 'Le mot de passe doit contenir au moins 6 caractères.');
  if (c.includes('invalid-email') || c.includes('missing-email')) return L('Please enter a valid email.', 'يرجى إدخال بريد صحيح.', 'Veuillez saisir un e-mail valide.');
  if (c.includes('too-many-requests')) return authMode === 'signup' ? L('Too many new accounts from this internet connection. On a shared school network this can take up to an hour; signing up at home, or on mobile data, works now.', 'حسابات جديدة كثيرة من هذا الاتصال بالإنترنت. على شبكة المدرسة المشتركة قد يستغرق ذلك حتى ساعة؛ التسجيل من البيت أو عبر بيانات الهاتف يعمل الآن.', 'Trop de nouveaux comptes depuis cette connexion. Sur le réseau de l’école, cela peut prendre jusqu’à une heure ; inscrivez-vous à la maison ou avec les données mobiles.') : L('Too many attempts. Wait a few minutes and try again.', 'محاولات كثيرة. انتظري قليلاً ثم حاولي.', 'Trop de tentatives. Réessayez dans quelques minutes.');
  if (c.includes('network')) return L('No connection. Check your internet.', 'لا يوجد اتصال بالإنترنت.', 'Pas de connexion internet.');
  return (e && e.message) || String(e);
}

// Sign in with Google or Microsoft (Firebase Authentication). A first-time account then picks its school,
// exactly like an account made with email and password.
const SSO = CFG.sso || {};
function ssoButtons() {
  if (!SSO.google && !SSO.microsoft) return '';
  const g = SSO.google ? `<button type="button" class="secondary sso" style="width:100%" onclick="ssoSignIn('google')"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.8c4.3-4 6.9-9.9 6.9-17.2z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.8c-2.1 1.4-4.8 2.3-8.5 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z"/></svg> ${L('Continue with Google', 'المتابعة بحساب Google', 'Continuer avec Google')}</button>` : '';
  const m = SSO.microsoft ? `<button type="button" class="secondary sso" style="width:100%" onclick="ssoSignIn('microsoft')"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 22 22"><rect width="10" height="10" fill="#F25022"/><rect x="12" width="10" height="10" fill="#7FBA00"/><rect y="12" width="10" height="10" fill="#00A4EF"/><rect x="12" y="12" width="10" height="10" fill="#FFB900"/></svg> ${L('Continue with Microsoft', 'المتابعة بحساب Microsoft', 'Continuer avec Microsoft')}</button>` : '';
  return `<div class="ssobox" style="display:grid;gap:8px;margin:12px 0">${g}${m}</div><div class="ordiv" role="separator"><span>${L('or', 'أو', 'ou')}</span></div>`;
}
async function ssoSignIn(kind) {
  let p;
  if (kind === 'google') { p = new F.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); }
  else { p = new F.OAuthProvider('microsoft.com'); p.setCustomParameters({ prompt: 'select_account' }); p.addScope('email'); }
  try { await F.signInWithPopup(fb.auth, p); flash = ''; }
  catch (e) {
    const c = String(e && e.code);
    if (c.includes('popup-blocked')) { try { await F.signInWithRedirect(fb.auth, p); return; } catch (e2) { e = e2; } }
    if (c.includes('popup-closed') || c.includes('cancelled-popup')) return;
    flash = c.includes('account-exists-with-different-credential')
      ? L('This email already has a Pathways account. Sign in with your password, or with the other button you used before.', 'لهذا البريد حساب في Pathways بالفعل. سجّلي الدخول بكلمة المرور، أو بالزر الآخر الذي استخدمتِه من قبل.', 'Cet e-mail a déjà un compte. Connectez-vous avec votre mot de passe ou l’autre bouton.')
      : c.includes('operation-not-allowed') || c.includes('configuration-not-found')
        ? L('This sign-in option is not switched on yet. Use your email and password for now.', 'خيار الدخول هذا غير مفعّل بعد. استخدمي البريد وكلمة المرور الآن.', 'Cette option n’est pas encore activée. Utilisez votre e-mail.')
        : c.includes('unauthorized-domain') ? L('This web address is not allowed to use this sign-in yet.', 'هذا العنوان غير مسموح له باستخدام هذا الدخول بعد.', 'Cette adresse n’est pas encore autorisée.')
        : authError(e);
    render();
  }
}
async function doSignIn() {
  try { await F.signInWithEmailAndPassword(fb.auth, loginEmail(val('aEmail')), val('aPass')); flash = ''; }
  catch (e) { flash = authError(e); render(); }
}
function readProfileForm() {
  const name = val('aName').trim();
  if (!name) { flash = t('nameReq'); render(); return null; }
  if (signupKind === 'ask') {
    const sn = val('aReqSchool').trim();
    if (!sn) { flash = L('Type your school’s name.', 'اكتبي اسم مدرستك.', 'Tapez le nom de votre école.'); render(); return null; }
    const r = val('aRole');
    return { name, kind: 'ask', role: ['parent', 'student', 'teacher'].includes(r) ? r : 'parent', schoolName: sn.slice(0, 120), country: joinCountry || '', city: val('aCity').trim().slice(0, 80) };
  }
  if (signupKind === 'new') { const sn = val('aSchool').trim(); if (!sn) { flash = t('nameReq'); render(); return null; } return { name, kind: 'new', inst: signupInst === 'university' ? 'university' : 'school', schoolName: sn, contact: val('aContact').trim().slice(0, 300), country: val('aCountry'), city: val('aCity').trim().slice(0, 80) }; }
  if (!foundSchool) { flash = t('codeNotFound'); render(); return null; }
  const role = (uniMode() ? ['student', 'teacher'] : ['parent', 'student', 'teacher']).includes(signupRole) ? signupRole : uniMode() ? 'student' : 'parent';
  if (role !== 'teacher' && (!val('aGrade') || !val('aClass'))) { flash = role === 'student' ? L('Choose your grade and class.', 'اختر صفك وفصلك.', 'Choisissez votre niveau et votre classe.') : L('Choose your child’s grade and class.', 'اختر صف طفلك وفصله.', 'Choisissez le niveau et la classe de votre enfant.'); render(); return null; }
  return { name, kind: 'join', role, schoolId: foundSchool.schoolId, grade: role === 'teacher' ? '' : val('aGrade'), cls: role === 'teacher' ? '' : val('aClass') };
}
async function doSignUp() {
  const p = readProfileForm(); if (!p) return;
  const uname = cleanUser(val('aUser'));
  if (useUsername && !/^[a-z0-9][a-z0-9._-]{2,29}$/.test(uname)) { flash = L('A username needs 3 to 30 letters or numbers (dots, dashes and _ are fine), with no spaces.', 'اسم المستخدم من ٣ إلى ٣٠ حرفاً أو رقماً (يمكن استخدام . و - و _) بدون مسافات.', 'Un identifiant : 3 à 30 lettres ou chiffres, sans espaces.'); return render(); }
  const email = useUsername ? uname + '@' + USER_DOMAIN : val('aEmail').trim(), pass = val('aPass');
  let cred;
  signingUp = true;
  try { cred = await F.createUserWithEmailAndPassword(fb.auth, email, pass); }
  catch (e) { signingUp = false; flash = useUsername && String(e && e.code).includes('email-already-in-use') ? L('That username is taken. Try adding a number, like sara2015.', 'اسم المستخدم مستخدم بالفعل. جرّب إضافة رقم، مثل sara2015.', 'Cet identifiant est pris. Ajoutez un chiffre.') : authError(e); return render(); }
  authUser = cred.user;
  try { await createProfile(p); } catch (e) { console.warn(e); }
  signingUp = false;
  // The first look at the school can run before the server has the new profile, and be refused; look again now.
  if (me && me.schoolId) watchSchool();
  if (!isUserAcct(email)) { try { await F.sendEmailVerification(cred.user); } catch (e) {} }
  flash = '';
}
async function completeProfile() {
  const p = readProfileForm(); if (!p) return;
  try { await createProfile(p); if (p.kind === 'ask') { flash = ''; render(); } } catch (e) { console.warn(e); flash = t('writeErr'); render(); }
}
function newCode() { let s = ''; const a = new Uint32Array(6); crypto.getRandomValues(a); a.forEach(n => { s += CODE_CHARS[n % CODE_CHARS.length]; }); return s; }
async function createProfile(p) {
  const ref = F.doc(fb.fs, 'users', authUser.uid), email = String(authUser.email || '');
  if (p.kind === 'ask') {
    const r = { school: p.schoolName, city: p.city, country: p.country, role: p.role, person: p.name.slice(0, 100), email: email.slice(0, 200), createdAt: F.serverTimestamp() };
    await F.setDoc(F.doc(fb.fs, 'schoolRequests', authUser.uid), r);
    myReq = r; signupKind = 'join'; askWho = ''; preName = ''; joinCountry = ''; dirSchools = null;
    return;
  }
  // Joining a school ends any earlier "my school isn't here" request.
  if (myReq) { F.deleteDoc(F.doc(fb.fs, 'schoolRequests', authUser.uid)).catch(() => {}); myReq = false; }
  if (p.kind === 'join') {
    // If the school imported this email in its roster, the account joins its class already approved.
    let inv = null;
    if (!isUserAcct(email)) { try { const x = await F.getDoc(F.doc(fb.fs, 'schools', p.schoolId, 'invites', email.toLowerCase())); if (x.exists()) inv = x.data(); } catch (e) {} }
    if (inv && (inv.role === 'student' || inv.role === 'parent')) { p.role = inv.role; p.grade = inv.grade; p.cls = inv.class; }
    if (inv && inv.role === 'teacher') { p.role = 'teacher'; p.grade = ''; p.cls = ''; }
    await F.setDoc(ref, { name: p.name.slice(0, 100), email, schoolId: p.schoolId, role: p.role, grade: p.grade, class: p.cls, approved: !!inv, createdAt: F.serverTimestamp() });
    if (p.role === 'student') await ensureStudentCode(p.schoolId, p.name, p.grade, p.cls);
    return;
  }
  let code = newCode();
  for (let i = 0; i < 5; i++) { const ex = await F.getDoc(F.doc(fb.fs, 'schoolCodes', code)); if (!ex.exists()) break; code = newCode(); }
  const sref = F.doc(F.collection(fb.fs, 'schools'));
  const sname = p.schoolName.slice(0, 120), uni = p.inst === 'university', gs = uni ? UNI_GRADES : DEFAULT_GRADES, cs = uni ? UNI_CLASSES : DEFAULT_CLASSES;
  await F.setDoc(sref, { name: sname, code, kind: uni ? 'university' : 'school', grades: gs, classes: cs, country: p.country || '', city: p.city || '', status: 'pending', contact: String(p.contact || '').slice(0, 300), adminEmail: email.slice(0, 200), createdBy: authUser.uid, createdAt: F.serverTimestamp() });
  await F.setDoc(F.doc(fb.fs, 'schoolCodes', code), { schoolId: sref.id, name: sname, kind: uni ? 'university' : 'school', grades: gs, classes: cs });
  await F.setDoc(ref, { name: p.name.slice(0, 100), email, schoolId: sref.id, role: 'admin', grade: '', class: '', approved: true, createdAt: F.serverTimestamp() });
}
async function doReset() {
  const email = val('aEmail').trim();
  if (!email) { flash = L('Type your email above first.', 'اكتبي بريدك أولاً.', "Saisissez d'abord votre e-mail."); return render(); }
  if (!email.includes('@') || isUserAcct(email)) { flash = L('A username has no email, so no reset link can be sent. Ask your teacher or school admin for help.', 'اسم المستخدم ليس له بريد إلكتروني، لذلك لا يمكن إرسال رابط. اطلب المساعدة من معلمك أو إدارة المدرسة.', 'Un identifiant n’a pas d’e-mail. Demandez de l’aide à votre enseignant.'); return render(); }
  try { await F.sendPasswordResetEmail(fb.auth, email); flash = t('resetSent'); } catch (e) { flash = authError(e); }
  render();
}
async function resendVerify() { try { await F.sendEmailVerification(authUser); flash = t('verifySent'); } catch (e) { flash = authError(e); } render(); }
async function checkVerified() {
  try { await authUser.reload(); if (authUser.emailVerified) { await authUser.getIdToken(true); flash = ''; startProfile(); return; } } catch (e) {}
  flash = t('notVerifiedYet'); render();
}
async function doSignOut() { stopAll(); signupRole = 'parent'; openCourse = null; joinCountry = ''; dirSchools = null; dirPick = ''; showCodeBox = false; grade = 'All'; cls = 'All'; page = ''; authMode = 'signin'; signupKind = 'join'; flash = ''; foundSchool = null; try { await F.signOut(fb.auth); } catch (e) {}
  // Clear this browser's saved copy of the data, so the next person who signs in here never sees the last person's.
  try { await F.clearCache(fb.fs); } catch (e) {}
  addr = ''; fuStore = null; try { localStorage.removeItem('roots-addr'); Object.keys(localStorage).filter(k => k.startsWith('roots-fu-')).forEach(k => localStorage.removeItem(k)); } catch (e) {}
  location.reload(); }

/* ---------- live data ---------- */
function stopData() { stopTeacherSubs(); stopCourseWork(); unsubs.forEach(u => { try { u(); } catch (e) {} }); unsubs = []; subKey = ''; S.users = []; S.reps = []; S.issueSets = {}; S.meetings = []; S.checks = {}; S.courses = []; S.assignments = []; S.subs = []; S.attendance = []; S.news = []; S.students = []; S.kids = {}; S.kidSubs = {}; S.kidAtt = {}; S.kidAssign = {}; S.kidCourses = {}; S.msgIn = []; S.msgOut = []; S.invites = []; S.timetable = []; S.kidTT = {}; stopView(); loadError = false; }
function stopAll() {
  knockUnsubs.forEach(u => { try { u(); } catch (e) {} }); knockUnsubs = []; knockKey = ''; S_knocksIn = []; if (myKnockUnsub) { try { myKnockUnsub(); } catch (e) {} myKnockUnsub = null; } myKnock = null;
  stopData();
  [profileUnsub, schoolUnsub].forEach(u => { if (u) { try { u(); } catch (e) {} } });
  profileUnsub = schoolUnsub = null; me = null; school = null; isOwner = false; allSchools = []; allDirectory = {}; allRequests = []; myReq = undefined;
}
const onErr = e => { console.warn('Roots load error', e); if (e && e.code === 'resource-exhausted') quotaHit = true; else loadError = true; softRender(); };
const list = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));

function startProfile() {
  if (profileUnsub) { try { profileUnsub(); } catch (e) {} }
  authState = 'loading'; render();
  profileUnsub = snap(F.doc(fb.fs, 'users', authUser.uid), snap => {
    if (!snap.exists()) { me = null; stopData(); authState = signingUp ? 'loading' : 'noProfile'; return render(); }
    const prevSid = me && me.schoolId;
    me = { id: snap.id, ...snap.data() };
    if ((themeOk(me.theme) ? me.theme : 'roots') !== currentTheme) applyTheme(me.theme);
    markSeen();
    if (addrOk(me.addr)) { addr = me.addr; try { localStorage.setItem('roots-addr', addr); } catch (e) {} }
    else if (addrOk(addr)) F.updateDoc(F.doc(fb.fs, 'users', authUser.uid), { addr }).catch(() => {});
    if (me.schoolId !== prevSid) watchSchool();
    if (!me.approved) { stopData(); authState = 'pending'; return render(); }
    const wasReady = authState === 'ready';
    authState = 'ready';
    // A change this device just made (like a parent linking a child) isn't on the server yet, so the security rules
    // would refuse the new data for a moment. Wait for the server to confirm it; linkChild restarts the data then.
    if (!(wasReady && snap.metadata && snap.metadata.hasPendingWrites)) startData();
    if (usageNow === null) checkUsage();
    wasReady ? softRender() : render();
  }, onErr);
  // Roots owner: the security rules only let the owner list every school.
  try {
    const u = snap(F.collection(fb.fs, 'schools'), s => {
      // Only the server can say this account is the owner: a copy left in this browser's cache by an earlier
      // sign-in must never show the owner's list to someone else.
      if (s.metadata && s.metadata.fromCache) return;
      isOwner = true; allSchools = list(s);
      if (!unsubsOwner.dir) {
        unsubsOwner.dir = true;
        unsubsOwner.push(snap(F.collection(fb.fs, 'directory'), d => { allDirectory = {}; d.docs.forEach(x => { allDirectory[x.id] = x.data(); }); if (!(d.metadata && d.metadata.fromCache)) autoList(); softRender(); }, () => {}));
        unsubsOwner.push(snap(F.collection(fb.fs, 'schoolRequests'), d => { allRequests = list(d); softRender(); }, () => {}));
      }
      softRender();
    }, () => { const was = isOwner || allSchools.length; isOwner = false; allSchools = []; allDirectory = {}; allRequests = []; if (was) softRender(); });
    unsubsOwner.push(u);
  } catch (e) {}
}
const unsubsOwner = [];
function watchSchool() {
  if (schoolUnsub) { try { schoolUnsub(); } catch (e) {} schoolUnsub = null; }
  if (!sid()) return;
  schoolUnsub = snap(F.doc(fb.fs, 'schools', sid()), s => { school = s.exists() ? { id: s.id, ...s.data() } : null; softRender(); }, onErr);
}

function startData() {
  try { if (localStorage.getItem('roots-remind') === '1' && window.Notification && Notification.permission === 'granted') startReminders(); } catch (e) {}
  const key = [me.schoolId, me.role, me.grade, me.class, (me.children || []).join(','), fullYear, lite, familyWide, adminWide].join('|');
  if (key === subKey) return;
  stopData(); subKey = key;
  const inSchool = F.where('schoolId', '==', sid());
  const mine = [F.where('grade', '==', me.grade), F.where('class', '==', me.class)];
  const sub = (q, fn) => unsubs.push(snap(q, s => { fn(s); softRender(); }, onErr));
  const issueSet = (name, q) => sub(q, s => { S.issueSets[name] = list(s); });
  const users = F.collection(fb.fs, 'users');
  sub(F.query(users, inSchool, F.where('role', '==', 'rep')), s => { S.reps = list(s); });
  if (!lite) sub(F.query(scol('news'), F.orderBy('createdAt', 'desc'), F.limit(5)), s => { S.news = list(s); }); // newest 5 only, so reads don't grow all year
  if (!isRep()) {
    const msgs = F.collection(fb.fs, 'schools', sid(), 'messages');
    sub(F.query(msgs, F.where('to', '==', uid()), F.orderBy('createdAt', 'desc'), F.limit(40)), s => { S.msgIn = list(s); });
    sub(F.query(msgs, F.where('from', '==', uid()), F.orderBy('createdAt', 'desc'), F.limit(40)), s => { S.msgOut = list(s); });
  }
  if (isAdmin()) sub(scol('invites'), s => { S.invites = list(s); });
  if (isAdmin() && !adminLite()) sub(F.query(scol('timetable'), F.limit(300)), s => { S.timetable = list(s); });
  if (adminLite()) { // Home shows today's classes only: weekly slots on today's weekday and one-off classes today
    const parts = {}, put = (k, s) => { parts[k] = list(s); const seen = new Set(); S.timetable = Object.values(parts).flat().filter(x => !seen.has(x.id) && seen.add(x.id)); };
    sub(F.query(scol('timetable'), F.where('days', 'array-contains', new Date().getDay())), s => put('w', s));
    sub(F.query(scol('timetable'), F.where('date', '==', localToday())), s => put('d', s));
  }
  if (isTeacher()) sub(F.query(scol('timetable'), F.where('teacherId', '==', uid())), s => { ttParts.own = list(s); mergeTT(); });
  if (isStudent()) sub(F.query(scol('timetable'), ...mine), s => { S.timetable = list(s); });
  if (canTeach()) {
    sub(scol('courses'), s => { S.courses = list(s); if (isTeacher()) { watchCourseWork(); watchMyStudents(); } });
    if (isAdmin()) {
      sub(F.query(scol('assignments'), ...(adminLite() ? [F.where('dueKey', '>=', today())] : win())), s => { S.assignments = list(s); });
    }
    if (isTeacher()) watchMyStudents();
  }
  if (isStudent()) {
    const pub = [...mine, F.where('published', '==', true)];
    sub(F.query(scol('courses'), ...pub), s => { S.courses = list(s); });
    sub(F.query(scol('assignments'), ...pub, ...win()), s => { S.assignments = list(s).filter(released); });
    sub(F.query(scol('submissions'), F.where('studentId', '==', uid()), ...win()), s => { S.subs = list(s); });
    if (!famLite()) sub(F.query(scol('attendance'), F.where('studentId', '==', uid()), F.where('date', '>=', attSince())), s => { S.attendance = list(s); });
  }
  if (isParent()) (me.children || []).slice(0, 6).forEach(cid => {
    sub(F.doc(fb.fs, 'users', cid), d => {
      if (!d.exists()) return;
      const k = { id: d.id, ...d.data() }, prev = S.kids[cid];
      S.kids[cid] = k;
      if (!prev || prev.grade !== k.grade || prev.class !== k.class) {
        const pub = [F.where('grade', '==', k.grade), F.where('class', '==', k.class), F.where('published', '==', true)];
        sub(F.query(scol('courses'), ...pub), s => { S.kidCourses[cid] = list(s); });
        sub(F.query(scol('assignments'), ...pub, ...win()), s => { S.kidAssign[cid] = list(s).filter(released); });
        sub(F.query(scol('timetable'), F.where('grade', '==', k.grade), F.where('class', '==', k.class)), s => { S.kidTT = S.kidTT || {}; S.kidTT[cid] = list(s); });
      }
    });
    sub(F.query(scol('submissions'), F.where('studentId', '==', cid), ...win()), s => { S.kidSubs[cid] = list(s); });
    sub(F.query(scol('attendance'), F.where('studentId', '==', cid), F.where('date', '>=', attSince())), s => { S.kidAtt[cid] = list(s); });
  });
  if (isAdmin()) {
    sub(F.query(users, inSchool, ...(adminLite() ? [F.where('approved', '==', false)] : [])), s => { S.users = list(s); S.students = S.users.filter(u => u.role === 'student'); });
    issueSet('school', F.query(scol('issues'), F.where('visibility', '==', 'schoolOnly')));
    issueSet('summary', F.query(scol('issues'), F.where('visibility', '==', 'classSummary')));
    sub(scol('meetings'), s => { S.meetings = list(s); });
    sub(scol('checks'), s => { S.checks = {}; s.docs.forEach(d => { S.checks[d.id] = d.data(); }); });
  } else if (isRep()) {
    sub(F.query(users, inSchool, ...mine), s => { S.users = list(s); });
    issueSet('class', F.query(scol('issues'), ...mine));
    sub(F.query(scol('meetings'), ...mine), s => { S.meetings = list(s); });
    sub(F.query(scol('checks'), ...mine), s => { S.checks = {}; s.docs.forEach(d => { S.checks[d.id] = d.data(); }); });
  } else if (!lite) {
    issueSet('own', F.query(scol('issues'), F.where('createdBy', '==', uid())));
    issueSet('summary', F.query(scol('issues'), ...mine, F.where('visibility', '==', 'classSummary')));
    sub(F.query(scol('meetings'), ...mine), s => { S.meetings = list(s); });
  }
}

// A teacher loads only the students in the grades they teach (not the whole school).
let studKey = null, studUnsub = null;
function watchMyStudents() {
  // Only the classes taught (grade + class), up to 30 in one query; more than that falls back to whole grades.
  const pairs = [...new Set(S.courses.filter(c => teachesCourse(c)).map(c => c.grade + '\u0001' + c.class))].sort();
  const gs = [...new Set(pairs.map(p => p.split('\u0001')[0]))].slice(0, 30);
  const key = pairs.join('|'); if (key === studKey) return;
  if (studUnsub) { try { studUnsub(); } catch (e) {} studUnsub = null; }
  studKey = key; S.students = []; S.users = [];
  const users = F.collection(fb.fs, 'users'), base = [F.where('schoolId', '==', sid()), F.where('role', '==', 'student')];
  // With no courses yet, show the whole school's students so new sign-ups can still be approved.
  const byClass = pairs.length && pairs.length <= 30 ? F.or(...pairs.map(p => { const [g, c] = p.split('\u0001'); return F.and(F.where('grade', '==', g), F.where('class', '==', c)); })) : null;
  const q = byClass ? F.query(users, F.and(...base, byClass)) : F.query(users, ...base, ...(gs.length ? [F.where('grade', 'in', gs)] : []));
  studUnsub = snap(q, s => { S.students = list(s); S.users = S.students; softRender(); }, onErr);
}
// A teacher loads assignments and submissions for their own courses only, so a 500-student school
// doesn't make every teacher download every submission in the school (keeps database reads low).
let workKey = null, workUnsubs = [], workParts = { a: {}, s: {}, m: {} };
function stopCourseWork() { if (studUnsub) { try { studUnsub(); } catch (e) {} studUnsub = null; } studKey = null; workUnsubs.forEach(u => { try { u(); } catch (e) {} }); workUnsubs = []; workParts = { a: {}, s: {}, m: {} }; ttParts = { own: ttParts.own || [] }; S.toMark = []; workKey = null; }
// A teacher loads only the timetable of their own classes (and slots that name them), not the whole school's.
let ttParts = {};
function mergeTT() { const seen = new Set(); S.timetable = Object.values(ttParts).flat().filter(x => !seen.has(x.id) && seen.add(x.id)); softRender(); }
function watchCourseWork() {
  const ids = S.courses.filter(c => teachesCourse(c, true)).map(c => c.id).sort();
  const key = ids.join(',') + '|' + fullYear;
  if (key === workKey) return;
  stopCourseWork(); workKey = key;
  S.assignments = [];
  const merge = () => { S.assignments = Object.values(workParts.a).flat(); softRender(); };
  for (let i = 0; i < ids.length; i += 30) {
    const chunk = ids.slice(i, i + 30), n = i / 30;
    workUnsubs.push(snap(F.query(scol('assignments'), F.where('courseId', 'in', chunk), ...win()), s => { workParts.a[n] = list(s); merge(); }, onErr));
    workUnsubs.push(snap(F.query(scol('timetable'), F.where('courseId', 'in', chunk)), s => { ttParts['c' + n] = list(s); mergeTT(); }, onErr));
    workUnsubs.push(snap(F.query(scol('submissions'), F.where('courseId', 'in', chunk), F.where('status', '==', 'submitted')), s => { workParts.m[n] = list(s); S.toMark = Object.values(workParts.m).flat(); softRender(); }, onErr));
  }
}

/* ---------- navigation ---------- */
function go(p) { if (page !== p) { stopView(); attKey = ''; openChat = null; clsOpen = null; clsSel = new Set(); hrOpen = null; hrSetup = false; hrDraft = null; } widenFamily(p); widenAdmin(p); page = p; openLesson = null; openAssign = null; editing = null; checkDirty = false; render(); window.scrollTo(0, 0); }
function setGrade(v) { grade = v; editing = null; checkDirty = false; render(); }
function setClass(v) { cls = v; editing = null; checkDirty = false; render(); }
function cycleLang() { lang = lang === 'en' ? 'fr' : lang === 'fr' ? 'ar' : 'en'; try { localStorage.setItem('roots-lang', lang); } catch (e) {} render(); }
function refreshNow() { render(); }
function cancelEdit() { editing = null; render(); }
/* ---------- personal themes (each person's choice, saved on their own account) ---------- */
const THEMES = [
  { id: 'roots', en: 'Roots', ar: 'جذور', fr: 'Roots', hint: ['Green and yellow', 'أخضر وأصفر', 'Vert et jaune'], n: '#2f5a37', g: '#2f8f5b', a: '#fde047', b: '#f7f9f4' },
  { id: 'ocean', en: 'Ocean', ar: 'المحيط', fr: 'Océan', hint: ['Blue and sky', 'أزرق وسماوي', 'Bleu et ciel'], n: '#14365c', g: '#1d63a6', a: '#7dd3fc', b: '#f4f8fc' },
  { id: 'sunset', en: 'Sunset', ar: 'الغروب', fr: 'Coucher de soleil', hint: ['Warm orange', 'برتقالي دافئ', 'Orange chaud'], n: '#4a1f2e', g: '#b8400e', a: '#fdba74', b: '#fffaf5' },
  { id: 'lavender', en: 'Lavender', ar: 'الخزامى', fr: 'Lavande', hint: ['Soft purple', 'بنفسجي هادئ', 'Violet doux'], n: '#33245a', g: '#6a45bd', a: '#e9d5ff', b: '#faf8fe' },
  { id: 'calm', en: 'Calm', ar: 'هادئ', fr: 'Calme', hint: ['Quiet, soft colours', 'ألوان هادئة ناعمة', 'Couleurs douces'], n: '#34403b', g: '#4c6e60', a: '#e7dcc2', b: '#f6f6f2' },
  { id: 'contrast', en: 'High contrast', ar: 'تباين عالٍ', fr: 'Contraste élevé', hint: ['Easiest to read', 'الأسهل في القراءة', 'Le plus lisible'], n: '#000000', g: '#0b5a1f', a: '#ffd60a', b: '#ffffff' }
];
const themeOk = id => THEMES.some(x => x.id === id);
let currentTheme = 'roots';
try { const t0 = localStorage.getItem('roots-theme'); if (themeOk(t0)) currentTheme = t0; } catch (e) {}
function applyTheme(id) {
  if (!themeOk(id)) id = 'roots';
  currentTheme = id;
  const h = document.documentElement;
  if (id === 'roots') { delete h.dataset.theme; h.classList.remove('themed'); } else { h.dataset.theme = id; h.classList.add('themed'); }
  try { localStorage.setItem('roots-theme', id); } catch (e) {}
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', id === 'roots' ? '#2f8f5b' : THEMES.find(x => x.id === id).n);
}
function themePicker() {
  return `<div class="panel"><h2>${L('Theme', 'المظهر', 'Thème')}</h2><p class="hint">${L('Choose how your courses and pages look. Only you see your choice, on every device you sign in on. Class colours set by teachers stay the same.', 'اختاري شكل مقرراتك وصفحاتك. اختيارك يظهر لكِ وحدك، على كل جهاز تسجّلين الدخول منه. ألوان الفصول التي يختارها المعلمون تبقى كما هي.', 'Choisissez l’apparence de vos cours et de vos pages. Vous seul voyez ce choix, sur tous vos appareils. Les couleurs de classe choisies par les enseignants ne changent pas.')}</p>
    <div class="themes" role="radiogroup" aria-label="${L('Theme', 'المظهر', 'Thème')}">${THEMES.map(x => `<button type="button" role="radio" aria-checked="${x.id === currentTheme}" class="themecard${x.id === currentTheme ? ' on' : ''}" onclick="setTheme('${x.id}')" style="--pn:${x.n};--pg:${x.g};--pa:${x.a};--pb:${x.b}"><span class="tprev" aria-hidden="true"><span class="ts"><i></i></span><span class="tm"><i></i><b></b></span></span><span class="tname">${L(x.en, x.ar, x.fr)}${x.id === currentTheme ? '<span aria-hidden="true">✓</span>' : ''}</span><em class="hint" style="font-style:normal;font-size:12px;margin:0">${L(...x.hint)}</em></button>`).join('')}</div></div>`;
}
async function setTheme(id) {
  if (!themeOk(id) || id === currentTheme) return;
  applyTheme(id); softRender();
  if (me && authUser) await guard(() => F.updateDoc(F.doc(fb.fs, 'users', uid()), { theme: id }));
}
function addrPicker(panel) {
  // Arabic speaks to men and women differently; each person picks how the app addresses them.
  const b = (v, ar, en, fr) => `<button type="button" role="radio" aria-checked="${addr === v}" class="${addr === v ? '' : 'secondary'}" onclick="setAddr('${v}')">${L0(en, ar, fr)}</button>`;
  const inner = `<div class="row" role="radiogroup" aria-label="${L0('How Arabic addresses you', 'صيغة المخاطبة بالعربية', 'Comment l’arabe s’adresse à vous')}" style="gap:8px;flex-wrap:wrap">${b('m', 'أنا رجل أو ولد', 'Address me as a man or boy', 'Au masculin')}${b('f', 'أنا امرأة أو بنت', 'Address me as a woman or girl', 'Au féminin')}</div>`;
  if (!panel) return inner;
  return `<div class="panel"><h2>${L0('Arabic wording', 'صيغة المخاطبة', 'Formulation en arabe')}</h2><p class="hint">${L0('Arabic speaks to men and women differently. Choose how the app addresses you in Arabic. Only you see this.', 'العربية تخاطب الرجل والمرأة بصيغتين. اختاري كيف يخاطبك التطبيق، واختيارك يظهر لكِ وحدك.', 'L’arabe s’adresse différemment aux hommes et aux femmes. Choisissez la forme. Vous seul la voyez.')}</p>${inner}</div>`;
}
async function setAddr(v) {
  if (!addrOk(v)) return;
  addr = v; try { localStorage.setItem('roots-addr', v); } catch (e) {}
  softRender();
  if (me && authUser) await guard(() => F.updateDoc(F.doc(fb.fs, 'users', uid()), { addr: v }));
}
/* ---------- preview with sample data (?demo=student|parent|teacher|admin) ----------
   The preview runs the real app on a made-up school kept in this browser tab (src/demo-fb.js, src/demo-data.js).
   It never talks to the school database, so it can't change anyone's records and uses none of the free daily reads. */
const DEMO_LABEL = r => r === 'student' ? L('Student', 'طالب', 'Élève') : r === 'parent' ? L('Parent', 'وليّ أمر', 'Parent') : r === 'teacher' ? L('Teacher', 'معلّم', 'Enseignant') : L('Head of school', 'إدارة المدرسة', 'Direction');
function demoBar() {
  if (!F.DEMO) return '';
  const r = F.demoRole();
  return `<div class="demobar" role="region" aria-label="${L('Preview', 'معاينة', 'Aperçu')}"><span class="demotext">👀 <b><span class="demot1">${L('Preview with a sample school', 'معاينة بمدرسة تجريبية', 'Aperçu avec une école d’exemple')}</span><span class="demot2">${L('Sample school', 'مدرسة تجريبية', 'École d’exemple')}</span></b><span class="demolong"> · ${L('nothing you do here reaches a real school', 'لا يصل شيء مما تفعله هنا إلى مدرسة حقيقية', 'rien n’atteint une vraie école')}</span></span>
  <label class="demopick"><span class="sr">${L('View as', 'العرض كـ', 'Voir en tant que')}</span><select aria-label="${L('View as', 'العرض كـ', 'Voir en tant que')}" onchange="demoSwitch(this.value)">${F.DEMO_ROLES.map(x => `<option value="${x}" ${x === r ? 'selected' : ''}>${L('View as', 'العرض كـ', 'Voir :')} ${DEMO_LABEL(x)}</option>`).join('')}</select></label>
  <span class="demoroles" role="group" aria-label="${L('View as', 'العرض كـ', 'Voir en tant que')}">${F.DEMO_ROLES.map(x => `<button class="${x === r ? 'active' : 'secondary'}" aria-pressed="${x === r}" onclick="demoSwitch('${x}')">${DEMO_LABEL(x)}</button>`).join('')}</span>
  <span class="demoacts"><button class="secondary" onclick="demoReset()" aria-label="${L('Start again', 'البدء من جديد', 'Recommencer')}">↺<span class="demolabel"> ${L('Start again', 'البدء من جديد', 'Recommencer')}</span></button>${F.demoForced() ? '' : `<button class="secondary" onclick="demoLeave()" aria-label="${L('Leave preview', 'إنهاء المعاينة', 'Quitter l’aperçu')}">✕<span class="demolabel"> ${L('Leave preview', 'إنهاء المعاينة', 'Quitter l’aperçu')}</span></button>`}</span></div>`;
}
function demoSwitch(r) { if (!F.DEMO || r === F.demoRole()) return; page = ''; openCourse = null; openChat = null; F.switchDemoRole(r); window.scrollTo(0, 0); }
function demoReset() { page = ''; openCourse = null; openChat = null; F.resetDemo(); window.scrollTo(0, 0); }
function demoLeave() { F.leaveDemo(); location.href = location.pathname; }
function openPreview(r) { try { sessionStorage.removeItem('pathways-demo-db'); } catch (e) {} const role = (F.DEMO_ROLES || []).includes(r) ? r : 'student'; location.href = location.pathname + '?demo=' + role; }
const canPreview = () => !F.DEMO && me && (canTeach() || isOwner);
function previewPanel() {
  if (!canPreview()) return '';
  return `<div class="panel previewpanel"><h2>👀 ${L('See the app as someone else', 'شاهد التطبيق كما يراه غيرك', 'Voir l’appli comme quelqu’un d’autre')}</h2>
  <p class="hint">${L('Opens a sample school with ready lessons, work, marks, attendance and messages, so every feature shows without typing. Your school’s real data is not used or changed.', 'تفتح مدرسة تجريبية فيها دروس وواجبات ودرجات وحضور ورسائل جاهزة، فتظهر كل الميزات دون كتابة. لا تُستخدم بيانات مدرستك الحقيقية ولا تتغيّر.', 'Ouvre une école d’exemple avec leçons, travaux, notes, présences et messages prêts. Les vraies données ne sont ni utilisées ni modifiées.')}</p>
  <div class="row">${F.DEMO_ROLES.map(x => `<button class="${x === 'student' ? '' : 'secondary'}" onclick="openPreview('${x}')">${DEMO_LABEL(x)}</button>`).join('')}</div></div>`;
}
async function guard(fn) { try { await fn(); return true; } catch (e) { console.warn(e); notify(t('writeErr')); return false; } }

/* ---------- dashboard ---------- */
function dashboard() {
  const issues = viewIssues(), open = activeCount(issues), resolved = issues.filter(i => i.status === 'closed').length;
  const overdue = issues.filter(i => i.due && new Date(i.due) < new Date(today()) && !['closed', 'rejected', 'duplicate'].includes(i.status)).length;
  const pendingMembers = (isStaff() || isTeacher()) ? S.users.filter(u => !u.approved).length : 0;
  return viewTitle(t('overview'), esc(school ? school.name : '') + (isAdmin() ? '' : ` · ${t('yourClass')}: ${esc(me.grade)} · ${esc(me.class)}`))
    + (pendingMembers ? `<div class="notice" style="cursor:pointer" onclick="go('members')">${t('newMembers')}: <b>${pendingMembers}</b> →</div>` : '')
    + (isAdmin() && S.users.length <= 1 && school ? `<div class="notice">${t('inviteTitle')}: <b class="code">${esc(school.code)}</b> — <a href="#" onclick="go('schoolSettings');return false">${t('schoolSettings')} →</a></div>` : '')
    + `<div class="cards">${[[issues.length, t('total')], [open, t('open')], [resolved, t('resolved')], [overdue, t('Overdue')]].map(([n, l]) => `<div class="card"><div class="metric">${n}</div><div class="muted">${l}</div></div>`).join('')}</div>
  <div class="two"><div class="panel"><h2>${L('Concerns by category', 'الملاحظات حسب التصنيف', 'Points par catégorie')}</h2>${categories.map(c => { const count = issues.filter(i => i.category === c[0]).length; return `<div class="bar"><span class="barlabel">${catLabel(c[0])}</span><div class="barline"><span style="width:${issues.length ? count / issues.length * 100 : 0}%"></span></div><strong>${count}</strong></div>`; }).join('')}</div>
  <div class="panel"><h2>${L('Latest actions', 'آخر الملاحظات', 'Derniers points suivis')}</h2>${issues.slice(0, 5).map(i => `<div class="item"><div class="row space"><strong>${esc(i.title)}</strong>${tag(i.status)}</div><p class="hint">${esc(i.grade)} · ${esc(i.class)} · ${catLabel(i.category)}</p></div>`).join('') || `<div class="empty">${L('No concerns yet', 'لا توجد ملاحظات بعد', 'Aucun point pour le moment')}</div>`}</div></div>
  <div class="notice">${L('Important: any urgent safeguarding, abuse, or immediate safety concern must use the school’s official safeguarding or emergency channels — not this app.', 'مهم: يجب الإبلاغ عن مخاوف حماية الطفل أو أي خطر عاجل عبر القنوات الرسمية للمدرسة، وليس عبر هذا التطبيق.', 'Important : tout danger immédiat ou problème de protection de l’enfance doit être signalé par les canaux officiels de l’école.')}</div>`;
}

/* ---------- checklist ---------- */
function checklist() {
  if (grade === 'All' || cls === 'All') return viewTitle(t('checklist'), t('choose')) + `<div class="panel">${t('choose')}<p class="hint">${L('Use the grade and class selectors at the top.', 'استخدمي خيارات الصف والفصل بالأعلى.', 'Sélectionnez le niveau et la classe en haut.')}</p></div>`;
  const c = categories[tab], items = c[2], values = (S.checks[checkKey(grade, cls)] || {}).values || {};
  const total = categories.reduce((s, c) => s + c[2].length, 0), done = Object.values(values).filter(v => v && v !== 'notReviewed').length;
  return viewTitle(t('checklist'), `${esc(grade)} · ${esc(cls)} · ${done}/${total} ${L('reviewed', 'تمت مراجعتها', 'points examinés')}`)
    + `<div class="panel"><div class="progress"><div style="width:${Math.round(done / total * 100)}%"></div></div><p class="hint">${Math.round(done / total * 100)}% ${L('completed', 'مكتمل', 'terminé')}</p>
  <div class="tabs">${categories.map((x, i) => `<button class="${i === tab ? 'active' : ''}" onclick="setTab(${i})">${catLabel(x[0])}</button>`).join('')}</div><h2>${catLabel(c[0])}</h2>
  ${items.map((x, i) => { const id = c[0] + '.' + i; return `<div class="checkrow"><div><strong>${lang === 'fr' ? itemFrench[tab][i] : lang === 'ar' ? x[1] : x[0]}</strong><div class="hint">${L('Check for this class', 'راجعي هذا البند للفصل', 'Évaluez ce point pour la classe')}</div></div>${drawSelect('ck_' + i, ['notReviewed', 'fine', 'attention', 'ask', 'idea'], values[id] || 'notReviewed', t, 'onchange="markDirty()"')}</div>`; }).join('')}
  <div class="row space" style="margin-top:20px"><button class="secondary" onclick="setTab(${Math.max(0, tab - 1)})">${L('Previous', 'السابق', 'Précédent')}</button><button onclick="saveChecks()">${t('save')}</button><button class="secondary" onclick="setTab(${Math.min(categories.length - 1, tab + 1)})">${L('Next category', 'التصنيف التالي', 'Catégorie suivante')}</button></div>
  ${checkDirty ? `<p class="hint">${L('Unsaved changes on this tab.', 'توجد تغييرات غير محفوظة.', 'Modifications non enregistrées.')}</p>` : ''}</div>`;
}
function setTab(i) {
  if (checkDirty) return ask(L('Discard unsaved changes on this tab?', 'تجاهل التغييرات غير المحفوظة؟', 'Abandonner les modifications ?'), () => { checkDirty = false; tab = i; render(); });
  tab = i; render();
}
async function saveChecks() {
  const key = checkKey(grade, cls), cur = { ...((S.checks[key] || {}).values || {}) };
  categories[tab][2].forEach((x, i) => { cur[categories[tab][0] + '.' + i] = val('ck_' + i); });
  const ok = await guard(() => F.setDoc(sdoc('checks', key), { grade, class: cls, values: cur, updatedBy: uid(), updatedAt: F.serverTimestamp() }));
  if (ok) { checkDirty = false; render(); }
}

/* ---------- concerns ---------- */
function issueForm(i) {
  i = i || {};
  const parent = !isStaff();
  const gSel = isAdmin() ? formSelect(t('grade'), 'iGrade', GR(), i.grade || (grade === 'All' ? GR()[0] : grade)) : '';
  const cSel = isAdmin() ? formSelect(t('class'), 'iClass', CL(), i.class || (cls === 'All' ? CL()[0] : cls)) : '';
  const vis = parent ? ['private', 'schoolOnly'] : visVals;
  return `<div class="panel" style="margin:0 0 20px"><h2>${editing !== 'new' ? L('Edit concern', 'تعديل الملاحظة', 'Modifier le point') : t('addConcern')}</h2>
  <div class="formgrid">${formInput(t('title'), 'iTitle', i.title, 'text', 'maxlength="200"')}${formSelect(t('category'), 'iCat', categories.map(x => x[0]), i.category || 'Academics', catLabel)}${gSel}${cSel}
  ${formSelect(t('priority'), 'iPriority', priorities, i.priority || 'Medium', t)}${formSelect(t('visibility'), 'iVis', vis, i.visibility || 'private', t)}
  ${parent ? '' : formSelect(t('status'), 'iStatus', statusVals, i.status || 'reported', t)}${parent ? '' : formInput(t('owner'), 'iOwner', i.owner || '', 'text', 'maxlength="200"')}${parent ? '' : formInput(t('due'), 'iDue', i.due || '', 'date')}</div>
  ${formArea(t('description'), 'iDescription', i.description)}${parent ? `<p class="hint">${t('visParentHint')}</p>` : formArea(t('schoolResponse'), 'iResponse', i.schoolResponse)}
  <div class="row"><button onclick="saveIssue()">${t('save')}</button><button class="secondary" onclick="cancelEdit()">${t('cancel')}</button>${isAdmin() && editing !== 'new' ? `<button class="warn" onclick="deleteIssue()">${t('del')}</button>` : ''}</div>
  <p class="hint">${L('Do not include student names or medical details.', 'لا تُضيفي أسماء الطلاب أو بياناتهم الطبية.', 'Ne saisissez ni noms d’élèves ni données médicales.')}</p></div>`;
}
function concerns() {
  const arr = viewIssues().filter(i => (i.title + ' ' + i.description + ' ' + i.category).toLowerCase().includes(search.toLowerCase()));
  const current = typeof editing === 'string' && editing !== 'new' ? allIssues().find(i => i.id === editing) : null;
  return viewTitle(t('concerns'), isAdmin() ? esc(school ? school.name : '') : `${t('yourClass')}: ${esc(me.grade)} · ${esc(me.class)}`, `<button onclick="startEdit('new')">+ ${t('addConcern')}</button>`)
    + (editing ? issueForm(current) : '')
    + `<div class="panel"><div class="field"><input aria-label="Search" placeholder="${t('filter')}" value="${esc(search)}" oninput="setSearch(this.value)"></div><div id="issuesTable">${issueTable(arr)}</div></div>`;
}
function issueTable(arr) {
  if (!arr.length) return `<div class="empty">${L('No matching concerns', 'لا توجد ملاحظات', 'Aucun point correspondant')}</div>`;
  return `<div class="scroll"><table><thead><tr><th>${t('title')}</th><th>${t('grade')} / ${t('class')}</th><th>${t('category')}</th><th>${t('priority')}</th><th>${t('status')}</th><th>${t('due')}</th><th class="no-print"></th></tr></thead><tbody>${arr.map(i => `<tr><td><strong>${esc(i.title)}</strong><div class="hint">${esc(String(i.description || '').slice(0, 140))}</div>${i.schoolResponse ? `<div class="hint"><b>${t('feedback')}:</b> ${esc(i.schoolResponse)}</div>` : ''}${!isStaff() && i.createdBy === uid() ? `<div class="hint">${tag(i.visibility)}</div>` : ''}</td><td>${esc(i.grade)} / ${esc(i.class)}</td><td>${catLabel(i.category)}</td><td>${tag(i.priority)}</td><td>${tag(i.status)}</td><td>${esc(i.due)}</td><td class="no-print">${isStaff() ? `<button class="tablebtn secondary" onclick="startEdit('${esc(i.id)}')">${t('edit')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
function startEdit(id) { editing = id; render(); const f = document.getElementById('iTitle') || document.getElementById('mTitle'); if (f) f.scrollIntoView({ block: 'center' }); }
function setSearch(v) { search = v; const el = document.getElementById('issuesTable'); if (el) el.innerHTML = issueTable(viewIssues().filter(i => (i.title + ' ' + i.description + ' ' + i.category).toLowerCase().includes(search.toLowerCase()))); }
async function saveIssue() {
  const title = val('iTitle').trim();
  if (!title) return notify(t('titleReq'));
  const isNew = editing === 'new';
  const o = { title: title.slice(0, 200), description: val('iDescription').slice(0, 4000), category: val('iCat'), priority: val('iPriority'), updatedBy: uid(), updatedAt: F.serverTimestamp() };
  if (!isStaff()) Object.assign(o, { grade: me.grade, class: me.class, status: 'reported', visibility: val('iVis') === 'schoolOnly' ? 'schoolOnly' : 'private', owner: '', due: '', schoolResponse: '' });
  else Object.assign(o, {
    grade: isAdmin() ? val('iGrade') : me.grade, class: isAdmin() ? val('iClass') : me.class,
    status: val('iStatus'), visibility: val('iVis'), owner: val('iOwner').slice(0, 200), due: val('iDue'), schoolResponse: val('iResponse').slice(0, 4000)
  });
  const ok = await guard(async () => {
    if (isNew) { Object.assign(o, { created: today(), createdBy: uid(), createdAt: F.serverTimestamp() }); await F.addDoc(scol('issues'), o); }
    else await F.updateDoc(sdoc('issues', editing), o);
  });
  if (ok) { editing = null; render(); }
}
function deleteIssue() { const id = editing; ask(t('delConcern'), async () => { if (await guard(() => F.deleteDoc(sdoc('issues', id)))) { editing = null; render(); } }); }

/* ---------- meetings ---------- */
function meetingForm(m) {
  m = m || {};
  return `<div class="panel" style="margin-bottom:15px"><h2>${editing === 'new' ? t('addMeeting') : L('Edit meeting', 'تعديل الاجتماع', 'Modifier la réunion')}</h2><div class="formgrid">${formInput(t('meetingTitle'), 'mTitle', m.title, 'text', 'maxlength="200"')}${formInput(t('date'), 'mDate', m.date || today(), 'date')}
  ${isAdmin() ? formSelect(t('grade'), 'mGrade', GR(), m.grade || (grade === 'All' ? GR()[0] : grade)) + formSelect(t('class'), 'mClass', CL(), m.class || (cls === 'All' ? CL()[0] : cls)) : ''}</div>
  ${formArea(t('agenda'), 'mAgenda', m.agenda)}${formArea(t('minutes'), 'mMinutes', m.minutes)}${formArea(t('actions'), 'mActions', m.actions)}
  <div class="row"><button onclick="saveMeeting()">${t('save')}</button><button class="secondary" onclick="cancelEdit()">${t('cancel')}</button>${editing !== 'new' ? `<button class="warn" onclick="deleteMeeting()">${t('del')}</button>` : ''}</div></div>`;
}
function meetings() {
  const items = filtered(S.meetings).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  return viewTitle(t('meetings'), isAdmin() ? esc(school ? school.name : '') : `${t('yourClass')}: ${esc(me.grade)} · ${esc(me.class)}`, isStaff() ? `<button onclick="startEdit('new')">+ ${t('addMeeting')}</button>` : '')
    + (editing && isStaff() ? meetingForm(editing === 'new' ? null : S.meetings.find(x => x.id === editing)) : '')
    + `<div class="three">${items.map(m => `<div class="panel"><div class="row space"><h3>${esc(m.title)}</h3><span class="pill">${esc(m.date)}</span></div><div class="hint">${esc(m.grade)} · ${esc(m.class)}</div>
    <p><strong>${t('agenda')}</strong><br>${esc(m.agenda || '—').replace(/\n/g, '<br>')}</p><p><strong>${t('minutes')}</strong><br>${esc(m.minutes || '—').replace(/\n/g, '<br>')}</p><p><strong>${t('actions')}</strong><br>${esc(m.actions || '—').replace(/\n/g, '<br>')}</p>
    ${isStaff() ? `<button class="secondary" onclick="startEdit('${esc(m.id)}')">${t('edit')}</button>` : ''}</div>`).join('') || `<div class="panel empty">${L('No meetings yet', 'لا توجد اجتماعات بعد', 'Aucune réunion')}</div>`}</div>`;
}
async function saveMeeting() {
  if (!val('mTitle').trim()) return notify(t('titleReq'));
  const isNew = editing === 'new';
  const x = { title: val('mTitle').trim().slice(0, 200), date: val('mDate'), grade: isAdmin() ? val('mGrade') : me.grade, class: isAdmin() ? val('mClass') : me.class,
    agenda: val('mAgenda').slice(0, 4000), minutes: val('mMinutes').slice(0, 8000), actions: val('mActions').slice(0, 4000), updatedBy: uid(), updatedAt: F.serverTimestamp() };
  const ok = await guard(async () => { if (isNew) { x.createdBy = uid(); await F.addDoc(scol('meetings'), x); } else await F.updateDoc(sdoc('meetings', editing), x); });
  if (ok) { editing = null; render(); }
}
function deleteMeeting() { const id = editing; ask(L('Delete this meeting?', 'حذف هذا الاجتماع؟', 'Supprimer cette réunion ?'), async () => { if (await guard(() => F.deleteDoc(sdoc('meetings', id)))) { editing = null; render(); } }); }

/* ---------- representatives ---------- */
function representatives() {
  const reps = filtered(S.reps).sort((a, b) => (GR().indexOf(a.grade) - GR().indexOf(b.grade)) || String(a.class).localeCompare(String(b.class)));
  return viewTitle(t('representatives'), t('repDirectory'))
    + (isAdmin() ? `<div class="notice">${t('assignHint')} <a href="#" onclick="go('members');return false">${t('members')} →</a></div>` : '')
    + `<div class="panel scroll"><table><thead><tr><th>${t('name')}</th><th>${t('email')}</th><th>${t('grade')}</th><th>${t('class')}</th></tr></thead><tbody>${reps.map(r => `<tr><td>${esc(r.name)}</td><td>${esc(r.email)}</td><td>${esc(r.grade)}</td><td>${esc(r.class)}</td></tr>`).join('') || `<tr><td colspan="4" class="empty">${t('noMembers')}</td></tr>`}</tbody></table></div>`;
}

/* ---------- members ---------- */
function members() {
  const users = (isAdmin() || isTeacher() ? filtered(S.users) : S.users).slice().sort((a, b) => (a.approved === b.approved ? 0 : a.approved ? 1 : -1) || String(a.name).localeCompare(String(b.name)));
  const bulk = bulkWaiting(users);
  return viewTitle(t('members'), isAdmin() ? esc(school ? school.name : '') : isTeacher() ? L('Students', 'الطلاب', 'Élèves') : `${t('yourClass')}: ${esc(me.grade)} · ${esc(me.class)}`,
      `<div class="row">${isAdmin() ? `<button class="secondary" onclick="exportRecords()">⤓ ${L('Student records (CSV)', 'ملفات الطلاب (CSV)', 'Dossiers élèves (CSV)')}</button>` : ''}${isAdmin() ? `<button class="secondary" onclick="importRoster()">⇪ ${L('Import student list', 'استيراد قائمة الطلاب', 'Importer la liste')}</button>` : ''}${bulk.length ? `<button onclick="approveAllWaiting()">✓ ${L('Approve all waiting', 'الموافقة على كل المنتظرين', 'Approuver tous les comptes en attente')} (${bulk.length})</button>` : ''}</div>`)
    + (isAdmin() && S.invites.length ? `<div class="notice">${L('Imported list', 'القائمة المستوردة', 'Liste importée')}: ${S.invites.length} · ${L('joined', 'انضموا', 'inscrits')}: ${S.invites.filter(i => S.users.some(u => String(u.email || '').toLowerCase() === i.id)).length}. ${L('People on the list are approved automatically when they sign up with the same email.', 'يُعتمد من في القائمة تلقائياً عند التسجيل بالبريد نفسه.', 'Les personnes de la liste sont approuvées dès leur inscription avec le même e-mail.')}</div>` : '')
    + (bulk.length ? `<p class="hint">${isAdmin() ? L('Approves the students and parents shown below (use the grade and class filters at the top to approve one class at a time). Teachers are approved one by one.', 'يوافق على الطلاب وأولياء الأمور الظاهرين أدناه (استخدمي فلتر الصف والفصل للموافقة على فصل واحد). يُوافَق على المعلمين واحداً واحداً.', 'Approuve les élèves et parents affichés (filtrez par niveau et classe pour une classe à la fois). Les enseignants sont approuvés un par un.') : L('Approves the waiting students shown below. Use the grade and class filters at the top to approve one class at a time.', 'يوافق على الطلاب المنتظرين الظاهرين أدناه. استخدمي فلتر الصف والفصل للموافقة على فصل واحد.', 'Approuve les élèves en attente affichés. Filtrez par niveau et classe.')}</p>` : '')
    + `<div class="panel scroll"><table><thead><tr><th>${t('name')}</th><th>${t('email')}</th><th>${t('grade')} / ${t('class')}</th><th>${t('role')}</th><th>${t('status')}</th><th></th></tr></thead><tbody>
  ${users.map(u => `<tr><td>${esc(u.name)}</td><td>${esc(shownEmail(u.email))}</td><td>${esc(u.grade || '—')} / ${esc(u.class || '—')}</td><td>${esc(roleLabel(u.role))}</td><td>${u.approved ? `<span class="pill">${t('approved')}</span>` : `<span class="pill gold">${t('waiting')}</span>`}</td>
  <td>${u.id === uid() ? '' : isTeacher() ? (u.role === 'student' ? `<button class="tablebtn ${u.approved ? 'secondary' : ''}" onclick="setApproved('${esc(u.id)}',${!u.approved})">${u.approved ? t('unapprove') : t('approve')}</button>` : '') : isAdmin() ? `<button class="tablebtn secondary" onclick="editMember('${esc(u.id)}')">${t('edit')}</button>${u.role === 'student' ? ` <button class="tablebtn secondary" onclick="editRecord('${esc(u.id)}')">${L('Record', 'الملف', 'Dossier')}</button>` : ''}` : (u.role === 'parent' ? `<button class="tablebtn ${u.approved ? 'secondary' : ''}" onclick="setApproved('${esc(u.id)}',${!u.approved})">${u.approved ? t('unapprove') : t('approve')}</button>` : '')}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">${t('noMembers')}</td></tr>`}
  </tbody></table></div><p class="hint">${L('Approve only people you can confirm are parents of this class.', 'وافقي فقط على من تتأكدين أنهم أولياء أمور في هذا الفصل.', 'N’approuvez que les parents confirmés de cette classe.')}</p>`;
}
async function setApproved(id, v) { await guard(() => F.updateDoc(F.doc(fb.fs, 'users', id), { approved: v })); }
function importRoster() {
  modal(`<h2>${L('Import student list', 'استيراد قائمة الطلاب', 'Importer la liste des élèves')}</h2>
  <p class="hint">${L('One person per line: Name, email, grade, class, role. Role is student or parent (student if left out). You can paste straight from Excel or Google Sheets.', 'شخص في كل سطر: الاسم، البريد، الصف، الفصل، الدور (طالب أو ولي أمر، والافتراضي طالب). يمكنك اللصق من إكسل أو جوجل شيتس.', 'Une personne par ligne : nom, e-mail, niveau, classe, rôle (student ou parent). Collez depuis Excel ou Sheets.')}</p>
  <p class="hint">${L('Grades', 'الصفوف', 'Niveaux')}: ${esc(GR().join(', '))} · ${L('Classes', 'الفصول', 'Classes')}: ${esc(CL().join(', '))}</p>
  <textarea id="rosterText" style="min-height:220px" placeholder="Aisha Khan, aisha@example.com, Grade 5, A, student"></textarea>
  <div class="row"><button onclick="saveRoster()">${L('Import', 'استيراد', 'Importer')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function parseRoster(text) {
  const ok = [], bad = [];
  String(text || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((line, i) => {
    const f = line.split(/\t|,|;/).map(x => x.trim());
    const [name, email, g, c] = f, role = (f[4] || 'student').toLowerCase();
    if (i === 0 && /mail/i.test(email || '')) return; // header row
    if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '') || !GR().includes(g) || !CL().includes(c) || !['student', 'parent'].includes(role)) bad.push(i + 1);
    else ok.push({ id: email.toLowerCase(), name: name.slice(0, 100), role, grade: g, class: c });
  });
  return { ok, bad };
}
async function saveRoster() {
  const { ok, bad } = parseRoster(val('rosterText'));
  if (bad.length) return notify(L(`Check lines ${bad.slice(0, 15).join(', ')}: each needs a name, an email, a grade and class from your school settings, and student or parent.`, `راجعي الأسطر ${bad.slice(0, 15).join('، ')}: يلزم الاسم والبريد وصف وفصل من إعدادات المدرسة وطالب أو ولي أمر.`, `Vérifiez les lignes ${bad.slice(0, 15).join(', ')}.`));
  if (!ok.length) return;
  closeModal();
  let done = 0, failed = 0;
  for (let i = 0; i < ok.length; i += 25) {
    const r = await Promise.allSettled(ok.slice(i, i + 25).map(x => F.setDoc(sdoc('invites', x.id), { name: x.name, role: x.role, grade: x.grade, class: x.class, createdBy: uid(), createdAt: F.serverTimestamp() })));
    r.forEach(x => x.status === 'fulfilled' ? done++ : failed++);
  }
  notify(L(`Imported ${done}. Now send them your class or school link: they're approved as soon as they sign up with that email.`, `تم استيراد ${done}. أرسلي لهم رابط الفصل أو المدرسة، وسيُعتمدون فور التسجيل بالبريد نفسه.`, `${done} importés. Envoyez le lien de classe : ils sont approuvés dès l’inscription.`) + (failed ? ' ' + L(`${failed} failed.`, `تعذّر ${failed}.`, `${failed} échecs.`) : ''));
}
// Bulk approval: students and parents only (teachers keep one-by-one approval, since they get teaching rights).
function bulkWaiting(users) {
  if (isAdmin()) return users.filter(u => !u.approved && u.id !== uid() && (u.role === 'student' || u.role === 'parent'));
  if (isTeacher()) return filtered(users).filter(u => !u.approved && u.role === 'student');
  return [];
}
function approveAllWaiting() {
  const ids = bulkWaiting(isAdmin() ? filtered(S.users) : S.users).map(u => u.id);
  if (!ids.length) return;
  ask(L(`Approve ${ids.length} waiting accounts?`, `الموافقة على ${ids.length} حساباً منتظراً؟`, `Approuver ${ids.length} comptes en attente ?`), async () => {
    let done = 0, failed = 0;
    for (let i = 0; i < ids.length; i += 20) {
      const r = await Promise.allSettled(ids.slice(i, i + 20).map(id => F.updateDoc(F.doc(fb.fs, 'users', id), { approved: true })));
      r.forEach(x => x.status === 'fulfilled' ? done++ : failed++);
    }
    if (done) logAct('approve all', `${done} accounts approved`);
    notify(L(`Approved ${done}.`, `تمت الموافقة على ${done}.`, `${done} approuvés.`) + (failed ? ' ' + L(`${failed} could not be approved.`, `تعذّرت الموافقة على ${failed}.`, `${failed} non approuvés.`) : ''));
  });
}
function editMember(id, tries = 0) {
  const u = S.users.find(x => x.id === id);
  if (!u) { if (adminLite() || (adminWide && tries < 20)) { widenAdmin('members'); setTimeout(() => editMember(id, tries + 1), 250); } return; }
  modal(`<h2>${esc(u.name)}</h2><p class="hint">${esc(shownEmail(u.email))}</p>
  ${formSelect(t('role'), 'uRole', uniMode() && u.role !== 'parent' ? ['student', 'teacher', 'rep', 'admin'] : ['parent', 'student', 'teacher', 'rep', 'admin'], u.role, roleLabel)}
  <div class="formgrid">${formSelect(t('grade'), 'uGrade', ['', ...GR()], u.grade || '', v => v || '—')}${formSelect(t('class'), 'uClass', ['', ...CL()], u.class || '', v => v || '—')}</div>
  ${formSelect(t('status'), 'uApproved', ['yes', 'no'], u.approved ? 'yes' : 'no', v => v === 'yes' ? t('approved') : t('waiting'))}
  <div class="row"><button onclick="saveMember('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>
  ${isAdmin() && id !== uid() ? `<details style="margin-top:14px"><summary>${L('Delete this person and their data', 'حذف هذا الشخص وبياناته', 'Supprimer cette personne et ses données')}</summary><p class="hint">${L('Removes their profile, hand-ins and marks, attendance, live-class joins, report comments, office record, invitation and consent from this school. Messages stay with the people who received them. Download a backup first if you may need these records.', 'يحذف ملفه وتسليماته ودرجاته وحضوره وانضمامه للحصص المباشرة وتعليقات الشهادات وسجله وفي المدرسة دعوته وموافقته. تبقى الرسائل عند من استلمها. نزّلي نسخة احتياطية أولاً إن احتجتِ هذه السجلات.', 'Supprime son profil, ses rendus et notes, présences, commentaires, dossier, invitation et consentement. Les messages restent chez leurs destinataires.')}</p><button class="warn" onclick="deletePerson('${esc(id)}')">${L('Delete for good', 'حذف نهائي', 'Supprimer définitivement')}</button></details>` : ''}`);
}
async function saveMember(id) {
  const role = val('uRole');
  let g = val('uGrade'), c = val('uClass');
  if (role === 'admin' || role === 'teacher') { g = ''; c = ''; }
  else if (!g || !c) return notify(L('Parents and representatives need a grade and class.', 'يحتاج أولياء الأمور والممثلون إلى صف وفصل.', 'Un niveau et une classe sont requis.'));
  const data = { role, grade: g, class: c, approved: val('uApproved') === 'yes' };
  closeModal();
  const before = S.users.find(x => x.id === id) || {};
  if (await guard(() => F.updateDoc(F.doc(fb.fs, 'users', id), data))) logAct('member', `${before.name || id}: ${before.role}→${role}${before.approved !== data.approved ? (data.approved ? ', approved' : ', approval removed') : ''}`);
}

/* ---------- classes: who teaches each class, its students and its substitutes (school admin) ---------- */
// A course is one subject for one class. Its teachers: the main teacher, up to 4 more, and substitutes whose
// access runs only between the dates the admin set. 'teach' substitutes do everything the class teacher does;
// 'cover' substitutes take the class (live classes, attendance) but don't mark or change lessons.
const tsMs = v => !v ? 0 : v.toMillis ? v.toMillis() : v.seconds !== undefined ? v.seconds * 1000 : new Date(v).getTime();
const subNow = (c, id = uid()) => { const s = ((c && c.subs) || {})[id], n = Date.now(); return s && tsMs(s.from) <= n && n < tsMs(s.until) ? s : null; };
function teachesCourse(c, full) {
  if (!c || !me) return false;
  if (c.teacherId === uid() || (c.coTeachers || []).includes(uid())) return true;
  const s = subNow(c); return !!s && (!full || s.can === 'teach');
}
const dayOf = v => { const d = new Date(tsMs(v)); return ymd(d); };
const lastDayOf = v => { const d = new Date(tsMs(v) - 1); return ymd(d); };
const subCanLabel = k => k === 'teach' ? L('Teaches fully', 'تدرّس بالكامل', 'Enseigne pleinement') : L('Covers lessons', 'تغطي الحصص', 'Remplace en classe');
function subNote(c) {
  const s = subNow(c);
  return s ? `${L('You are the substitute for this class until', 'أنتِ المعلمة البديلة لهذا الفصل حتى', 'Vous remplacez dans cette classe jusqu’au')} ${esc(fmtDate(lastDayOf(s.until)))}. ${s.can === 'teach' ? L('You can teach, mark and take attendance.', 'يمكنك التدريس والتصحيح وأخذ الحضور.', 'Vous pouvez enseigner, corriger et faire l’appel.') : L('You can run live classes and take attendance. Marking and lesson changes stay with the class teacher.', 'يمكنك إدارة الحصص المباشرة وأخذ الحضور. يبقى التصحيح وتعديل الدروس للمعلمة الأساسية.', 'Vous pouvez faire cours en direct et l’appel. Les notes et les leçons restent à l’enseignant.')}` : '';
}
function courseStaff(c) {
  const name = id => (S.users.find(u => u.id === id) || {}).name || '';
  const out = [{ id: c.teacherId, name: c.teacherName || name(c.teacherId), tag: '' }];
  (c.coTeachers || []).forEach(id => out.push({ id, name: name(id) || L('Teacher', 'معلم', 'Enseignant'), tag: L('Also teaches', 'تدرّس أيضاً', 'Co-enseignant') }));
  Object.entries(c.subs || {}).forEach(([id, s]) => { if (subNow(c, id)) out.push({ id, name: s.name || name(id), tag: L('Substitute until', 'بديلة حتى', 'Remplaçant jusqu’au') + ' ' + fmtDate(lastDayOf(s.until)), sub: true }); });
  return out;
}
function staffLine(c) {
  const more = courseStaff(c).slice(1);
  return more.length ? `<div class="hint" style="color:inherit;opacity:.9">${more.map(p => esc(p.name) + (p.sub ? ' (' + L('substitute', 'بديلة', 'remplaçant') + ')' : '')).join(' · ')}</div>` : '';
}
const staffPeople = () => (S.users || []).filter(u => (u.role === 'teacher' || u.role === 'admin') && u.approved).sort((a, b) => String(a.name).localeCompare(String(b.name)));
const staffName = u => u.name + (u.role === 'admin' ? ' (' + roleLabel('admin') + ')' : '');
const cleanSubs = subs => Object.fromEntries(Object.entries(subs || {}).filter(([, s]) => tsMs(s.until) > Date.now()));
const clsLabel = () => uniMode() ? L('Year groups', 'المجموعات الدراسية', 'Promotions') : L('Classes', 'الفصول', 'Classes');
let clsOpen = null, clsList = [], clsSel = new Set();
function classCombos() {
  const m = new Map(), add = (g, c) => { if (!g || !c) return null; const k = g + '\u0001' + c; if (!m.has(k)) m.set(k, { g, c, st: [], cs: [] }); return m.get(k); };
  (S.users || []).filter(u => u.role === 'student').forEach(u => { const x = add(u.grade, u.class); if (x) x.st.push(u); });
  S.courses.forEach(c => { const x = add(c.grade, c.class); if (x) x.cs.push(c); });
  const gi = g => { const i = GR().indexOf(g); return i < 0 ? 999 : i; };
  return [...m.values()].filter(x => (grade === 'All' || x.g === grade) && (cls === 'All' || x.c === cls)).sort((a, b) => (gi(a.g) - gi(b.g)) || String(a.c).localeCompare(String(b.c)));
}
function classesPage() {
  if (clsOpen) return classView();
  clsList = classCombos();
  const waitT = (S.users || []).filter(u => u.role === 'teacher' && !u.approved).length;
  const invT = (S.invites || []).filter(i => i.role === 'teacher' && !S.users.some(u => String(u.email || '').toLowerCase() === i.id));
  return viewTitle(clsLabel(), L('Choose who teaches each class, add its students and arrange substitutes.', 'اختاري من يدرّس كل فصل، وأضيفي طلابه، ورتّبي المعلمين البدلاء.', 'Choisissez qui enseigne chaque classe, ajoutez ses élèves et organisez les remplacements.'),
      `<div class="row"><button onclick="newClass()">+ ${L('Set up a class', 'إعداد فصل', 'Créer une classe')}</button><button class="secondary" onclick="inviteTeachers()">✉ ${L('Invite teachers', 'دعوة معلمين', 'Inviter des enseignants')}</button></div>`)
    + (waitT ? `<div class="notice" style="cursor:pointer" onclick="go('members')">${L('Teachers waiting for your approval', 'معلمون بانتظار موافقتك', 'Enseignants en attente')}: <b>${waitT}</b> →</div>` : '')
    + (invT.length ? `<p class="hint">${L('Invited, not joined yet', 'تمت دعوتهم ولم ينضموا بعد', 'Invités, pas encore inscrits')}: ${invT.slice(0, 12).map(i => esc(i.name)).join(', ')}${invT.length > 12 ? '…' : ''}</p>` : '')
    + (clsList.length ? `<div class="three">${clsList.map((x, i) => {
      const names = [...new Set(x.cs.map(c => c.teacherName).filter(Boolean))], subs = x.cs.some(c => Object.keys(c.subs || {}).some(id => subNow(c, id)));
      const waiting = x.st.filter(u => !u.approved).length;
      return `<div class="panel item" style="cursor:pointer" onclick="openClass(${i})"><div class="row space"><h3>${esc(x.g)} · ${esc(x.c)}</h3>${subs ? `<span class="pill gold">${L('Substitute', 'بديلة', 'Remplaçant')}</span>` : ''}</div>
      <div class="hint">${pl(x.st.length - waiting, L('student', 'طالب', 'élève'), L('students', 'طلاب', 'élèves'))}${waiting ? ` · ${waiting} ${L('waiting', 'بانتظار الموافقة', 'en attente')}` : ''} · ${pl(x.cs.length, L('subject', 'مادة', 'matière'), L('subjects', 'مواد', 'matières'))}</div>
      <p>${names.length ? esc(names.slice(0, 3).join(', ')) + (names.length > 3 ? ' +' + (names.length - 3) : '') : `<span class="pill red">${L('No teacher yet', 'لا يوجد معلم بعد', 'Pas encore d’enseignant')}</span>`}</p></div>`; }).join('')}</div>`
      : `<div class="panel empty">${L('No classes yet. Set one up, or students appear here as they join.', 'لا توجد فصول بعد. أعدّي فصلاً، أو سيظهر الطلاب هنا عند انضمامهم.', 'Aucune classe. Créez-en une, ou les élèves apparaîtront en s’inscrivant.')}</div>`);
}
function openClass(i) { const x = clsList[i]; if (!x) return; clsOpen = { g: x.g, c: x.c }; clsSel = new Set(); render(); window.scrollTo(0, 0); }
function closeClass() { clsOpen = null; clsSel = new Set(); render(); window.scrollTo(0, 0); }
function newClass() {
  modal(`<h2>${L('Set up a class', 'إعداد فصل', 'Créer une classe')}</h2><div class="formgrid">${formSelect(t('grade'), 'ncG', GR(), grade !== 'All' ? grade : GR()[0])}${formSelect(t('class'), 'ncC', CL(), cls !== 'All' ? cls : CL()[0])}</div>
  <p class="hint">${L('Missing a grade or class? Add it in School settings first.', 'ينقصك صف أو فصل؟ أضيفيه أولاً في إعدادات المدرسة.', 'Il manque un niveau ? Ajoutez-le dans les paramètres.')}</p>
  <div class="row"><button onclick="openNewClass()">${L('Open', 'فتح', 'Ouvrir')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function openNewClass() { clsOpen = { g: val('ncG'), c: val('ncC') }; clsSel = new Set(); closeModal(); render(); window.scrollTo(0, 0); }
const classCourses = () => clsOpen ? S.courses.filter(c => c.grade === clsOpen.g && c.class === clsOpen.c).sort((a, b) => String(a.title).localeCompare(String(b.title))) : [];
const classStudents = () => clsOpen ? (S.users || []).filter(u => u.role === 'student' && u.grade === clsOpen.g && u.class === clsOpen.c).sort((a, b) => String(a.name).localeCompare(String(b.name))) : [];
function classView() {
  const { g, c } = clsOpen, cs = classCourses(), st = classStudents(), staff = staffPeople();
  const subRows = [];
  cs.forEach(co => Object.entries(co.subs || {}).forEach(([id, s]) => { let r = subRows.find(x => x.id === id && tsMs(x.s.from) === tsMs(s.from) && tsMs(x.s.until) === tsMs(s.until) && x.s.can === s.can); if (!r) subRows.push(r = { id, s, cs: [] }); r.cs.push(co.title); }));
  subRows.sort((a, b) => tsMs(a.s.from) - tsMs(b.s.from));
  const subState = s => { const n = Date.now(); return tsMs(s.until) <= n ? ['', L('Ended', 'انتهت', 'Terminé')] : tsMs(s.from) > n ? ['gold', L('Starts', 'تبدأ', 'Commence le') + ' ' + fmtDate(dayOf(s.from))] : ['', L('Now', 'الآن', 'En cours')]; };
  return `<p><a href="#" onclick="closeClass();return false">← ${clsLabel()}</a></p>`
    + viewTitle(`${esc(g)} · ${esc(c)}`, esc(school ? school.name : ''))
    + `<div class="panel"><div class="row space"><h2>${L('Teachers', 'المعلمون', 'Enseignants')}</h2><button onclick="newSubject()">+ ${L('Add a subject', 'إضافة مادة', 'Ajouter une matière')}</button></div>
    ${!staff.some(u => u.role === 'teacher') ? `<div class="notice">${L('No teachers have joined yet.', 'لم ينضم أي معلم بعد.', 'Aucun enseignant inscrit.')} <a href="#" onclick="inviteTeachers();return false">${L('Invite teachers', 'دعوة معلمين', 'Inviter des enseignants')} →</a></div>` : ''}
    ${cs.length && staff.length ? `<div class="dropstrip"><span class="hint">⠿ ${L('Drag a teacher onto a subject to make them its teacher, or tap Change.', 'اسحبي معلماً إلى مادة ليصبح معلمها، أو اضغطي «تغيير».', 'Glissez un enseignant sur une matière, ou touchez Modifier.')}</span><div class="row">${staff.map(u => `<span class="staffchip" data-drag="teacher" data-id="${esc(u.id)}" data-label="${esc(u.name)}" data-handle="1" data-kbd-drag="1" tabindex="0" role="button" aria-label="${esc(u.name)}: ${L('press Space, choose a subject with the arrow keys, press Space again', 'اضغطي المسافة، واختاري مادة بالأسهم، ثم اضغطي المسافة', 'Espace, flèches pour choisir, Espace')}">${avatarBubble(u.name)}<span>${esc(u.name)}</span></span>`).join('')}</div></div>` : ''}
    ${cs.length ? cs.map(co => { const extra = courseStaff(co).slice(1); return `<div class="item" data-drop="teacher" data-target="${esc(co.id)}" data-label="${esc(co.title)}"><div class="row space"><div class="grow"><b>${esc(co.title)}</b>${co.published === false ? ` <span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>` : ''}<div class="hint">${esc(co.teacherName || '—')}${extra.length ? ' · ' + extra.map(p => esc(p.name) + (p.sub ? ' (' + L('substitute', 'بديلة', 'remplaçant') + ')' : '')).join(' · ') : ''}</div></div><button class="secondary tablebtn" onclick="editStaff('${esc(co.id)}')">${L('Change', 'تغيير', 'Modifier')}</button></div></div>`; }).join('')
      : `<p class="empty">${L('No subjects in this class yet. Add one and choose its teacher.', 'لا توجد مواد في هذا الفصل بعد. أضيفي مادة واختاري معلمها.', 'Aucune matière. Ajoutez-en une et choisissez l’enseignant.')}</p>`}
    ${cs.length > 1 && staff.length ? `<details style="margin-top:10px"><summary>${L('One teacher for every subject in this class', 'معلم واحد لكل مواد هذا الفصل', 'Un enseignant pour toutes les matières')}</summary><div class="row" style="margin-top:8px">${drawSelect('allT', staff.map(u => u.id), staff[0].id, id => staffName(staff.find(u => u.id === id)), `aria-label="${L('Teacher', 'المعلم', 'Enseignant')}"`)}<button onclick="giveAllSubjects()">${L('Give all subjects', 'إسناد كل المواد', 'Attribuer tout')}</button></div></details>` : ''}</div>`
    + `<div class="panel"><div class="row space"><h2>${L('Substitute teachers', 'المعلمون البدلاء', 'Remplaçants')}</h2>${cs.length ? `<button class="secondary" onclick="addSub()">+ ${L('Add a substitute', 'إضافة بديل', 'Ajouter un remplaçant')}</button>` : ''}</div>
    ${subRows.length ? subRows.map((r, i) => { const [cl0, txt] = subState(r.s); return `<div class="item"><div class="row space"><div class="grow"><b>${esc(r.s.name || (S.users.find(u => u.id === r.id) || {}).name || '')}</b> <span class="pill ${cl0}">${esc(txt)}</span>
      <div class="hint">${esc(fmtDate(dayOf(r.s.from)))} – ${esc(fmtDate(lastDayOf(r.s.until)))} · ${esc(subCanLabel(r.s.can))} · ${esc(r.cs.join(', '))}</div></div><button class="warn tablebtn" onclick="endSub('${esc(r.id)}')">${tsMs(r.s.until) <= Date.now() ? L('Remove', 'إزالة', 'Retirer') : L('End now', 'إنهاء الآن', 'Terminer')}</button></div></div>`; }).join('')
      : `<p class="hint">${L('When a teacher is away, add a substitute with start and end dates. Their access to this class ends by itself on the last day.', 'عند غياب معلم، أضيفي بديلاً بتاريخ بداية ونهاية. ينتهي وصوله إلى هذا الفصل تلقائياً في آخر يوم.', 'Quand un enseignant est absent, ajoutez un remplaçant avec des dates. Son accès se termine seul le dernier jour.')}</p>`}</div>`
    + `<div class="panel"><div class="row space"><h2>${L('Students', 'الطلاب', 'Élèves')} <span class="hint">${st.length}</span></h2><button onclick="addStudents()">+ ${L('Add students', 'إضافة طلاب', 'Ajouter des élèves')}</button></div>
    ${st.length ? `<div id="clsBar" class="row" style="margin:12px 0 8px">${clsBar()}</div>` + classDropStrip() + st.map(u => `<label class="person opt" style="cursor:pointer" data-drag="student" data-id="${esc(u.id)}" data-label="${esc(u.name)}" data-home="${esc(g + '|' + c)}"><input type="checkbox" ${clsSel.has(u.id) ? 'checked' : ''} onchange="clsTick('${esc(u.id)}',this.checked)">${avatarBubble(u.name)}<span class="grow">${esc(u.name)}<span class="hint" style="display:block;font-weight:400">${esc(shownEmail(u.email))}</span></span>${u.approved ? '' : `<span class="pill gold">${t('waiting')}</span>`}<span class="draghandle" data-handle="1" data-kbd-drag="1" tabindex="0" role="button" onclick="event.preventDefault()" aria-label="${L('Move', 'نقل', 'Déplacer')} ${esc(u.name)} ${L('to another class: press Space, then the arrow keys', 'إلى فصل آخر: اضغطي المسافة ثم الأسهم', 'vers une autre classe : Espace puis flèches')}">⠿</span></label>`).join('')
      : `<p class="empty">${L('No students in this class yet.', 'لا يوجد طلاب في هذا الفصل بعد.', 'Aucun élève dans cette classe.')}</p>`}</div>`;
}
// Other classes to drop students on. Moving needs a yes, because parents move with their children.
function classDropStrip() {
  const { g, c } = clsOpen, others = classCombos().filter(x => !(x.g === g && x.c === c)); if (!others.length) return '';
  return `<div class="dropstrip sticky"><span class="hint">⠿ ${L('Drag a student onto a class to move them. Ticked students move together.', 'اسحبي طالباً إلى فصل لنقله. الطلاب المحددون ينتقلون معاً.', 'Glissez un élève sur une classe. Les élèves cochés suivent.')}</span><div class="row">${others.map(x => `<span class="classdrop" data-drop="student" data-target="${esc(x.g + '|' + x.c)}" data-label="${esc(x.g + ' · ' + x.c)}">🏫 ${esc(x.g)} · ${esc(x.c)}</span>`).join('')}</div></div>`;
}
function dropStudent(id, target) {
  const [g, c] = String(target || '').split('|'); if (!g || !c) return;
  const ids = clsSel.has(id) ? [...clsSel] : [id], who = ids.length === 1 ? ((S.users.find(u => u.id === id) || {}).name || '') : pl(ids.length, L('student', 'طالب', 'élève'), L('students', 'طلاب', 'élèves'));
  ask(L(`Move ${who} to ${g} · ${c}? Parents whose children all move go with them.`, `نقل ${who} إلى ${g} · ${c}؟ ينتقل أولياء الأمور الذين ينتقل كل أبنائهم معهم.`, `Déplacer ${who} vers ${g} · ${c} ? Les parents suivent si tous leurs enfants changent.`), () => moveStudents(ids, g, c, false));
}
async function dropTeacher(tid, courseId) {
  const co = S.courses.find(x => x.id === courseId), tu = staffPeople().find(u => u.id === tid); if (!co || !tu) return;
  if (co.teacherId === tu.id) return notify(L(`${tu.name} already teaches ${co.title}.`, `${tu.name} يدرّس ${co.title} بالفعل.`, `${tu.name} enseigne déjà ${co.title}.`));
  const ok = await guard(() => F.updateDoc(sdoc('courses', co.id), { teacherId: tu.id, teacherName: String(tu.name || '').slice(0, 100), coTeachers: (co.coTeachers || []).filter(x => x !== tu.id), updatedBy: uid(), updatedAt: F.serverTimestamp() }));
  if (ok) { logAct('class staff', `${co.title} (${co.grade} ${co.class}): ${tu.name}`); notify(L(`${tu.name} now teaches ${co.title} in ${co.grade} · ${co.class}.`, `أصبح ${tu.name} معلم ${co.title} في ${co.grade} · ${co.class}.`, `${tu.name} enseigne maintenant ${co.title}.`)); }
}
function clsBar() {
  if (!clsSel.size) return `<span class="hint">${L('Tick students to move them to another class.', 'حدّدي طلاباً لنقلهم إلى فصل آخر.', 'Cochez des élèves pour les changer de classe.')}</span>`;
  const g = GR().includes(clsOpen.g) ? clsOpen.g : GR()[0];
  return `<div class="grow"><b>${L(`Move ${pl(clsSel.size, 'ticked student', 'ticked students')} to`, `نقل الطلاب المحددين (${clsSel.size}) إلى`, `Déplacer ${clsSel.size} élève(s) vers`)}</b><div class="formgrid">${drawSelect('mvG', GR(), g, null, `aria-label="${t('grade')}"`)}${drawSelect('mvC', CL(), CL()[0], null, `aria-label="${t('class')}"`)}</div><div class="row"><button onclick="moveTicked()">${L('Move', 'نقل', 'Déplacer')}</button><button class="secondary" onclick="clsClear()">${t('cancel')}</button></div></div>`;
}
function clsTick(id, on) { if (on) clsSel.add(id); else clsSel.delete(id); const b = document.getElementById('clsBar'); if (b) b.innerHTML = clsBar(); }
function clsClear() { clsSel = new Set(); render(); }
function moveTicked() { const g = val('mvG'), c = val('mvC'); moveStudents([...clsSel], g, c, false); }
// Move students into a class. A parent whose children all move goes with them, so class news and meetings still reach them.
async function moveStudents(ids, g, c, approve) {
  if (!ids.length || !GR().includes(g) || !CL().includes(c)) return;
  const moving = new Set(ids), parents = (S.users || []).filter(p => p.role === 'parent' && (p.children || []).length && p.children.every(k => moving.has(k) || (S.users.find(u => u.id === k) || {}).grade === g && (S.users.find(u => u.id === k) || {}).class === c) && p.children.some(k => moving.has(k)) && (p.grade !== g || p.class !== c));
  let done = 0, failed = 0;
  const jobs = ids.map(id => () => F.updateDoc(F.doc(fb.fs, 'users', id), { grade: g, class: c, ...(approve ? { approved: true } : {}) })).concat(parents.map(p => () => F.updateDoc(F.doc(fb.fs, 'users', p.id), { grade: g, class: c })));
  for (let i = 0; i < jobs.length; i += 20) { const r = await Promise.allSettled(jobs.slice(i, i + 20).map(f => f())); r.forEach(x => x.status === 'fulfilled' ? done++ : failed++); }
  const nSt = Math.min(done, ids.length);
  if (done) logAct('class move', `${nSt} students${parents.length ? ' and ' + parents.length + ' parents' : ''} → ${g} ${c}`);
  clsSel = new Set(); closeModal();
  notify(L(`${pl(nSt, 'student', 'students')} now in ${g} · ${c}.`, `أصبح ${nSt} من الطلاب في ${g} · ${c}.`, `${pl(nSt, 'élève', 'élèves')} maintenant en ${g} · ${c}.`) + (parents.length ? ' ' + L(`Their ${pl(parents.length, 'parent', 'parents')} moved with them.`, `انتقل معهم ${parents.length} من أولياء الأمور.`, `${pl(parents.length, 'parent suit', 'parents suivent')}.`) : '') + (failed ? ' ' + L(`${failed} could not be moved.`, `تعذّر نقل ${failed}.`, `${failed} non déplacés.`) : ''));
}
function addStudents() {
  const { g, c } = clsOpen;
  const others = (S.users || []).filter(u => u.role === 'student' && !(u.grade === g && u.class === c)).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const anyWaiting = others.some(u => !u.approved);
  modal(`<h2>${L('Add students to', 'إضافة طلاب إلى', 'Ajouter des élèves à')} ${esc(g)} · ${esc(c)}</h2>
  <h3>${L('Students already in your school', 'طلاب موجودون في مدرستك', 'Élèves déjà dans l’école')}</h3>
  ${others.length ? `<input id="asFind" placeholder="${L('Search by name or email…', 'ابحثي بالاسم أو البريد…', 'Chercher par nom ou e-mail…')}" aria-label="${L('Search', 'بحث', 'Chercher')}" oninput="asFilter(this.value)">
  <div id="asList" style="max-height:38vh;overflow:auto;margin:8px 0">${others.map(u => `<label class="opt person" data-k="${esc(String(u.name + ' ' + (u.email || '')).toLowerCase())}"><input type="checkbox" class="asTick" value="${esc(u.id)}"><span class="grow">${esc(u.name)}<span class="hint" style="display:block;font-weight:400">${esc(u.grade || '—')} · ${esc(u.class || '—')}${u.approved ? '' : ' · ' + t('waiting')}</span></span></label>`).join('')}</div>
  ${anyWaiting ? `<label class="opt"><input type="checkbox" id="asApprove" checked> ${L('Approve waiting students I move', 'الموافقة على الطلاب المنتظرين الذين أنقلهم', 'Approuver les élèves en attente déplacés')}</label>` : ''}
  <div class="row"><button onclick="moveChosen()">${L('Move ticked students here', 'نقل الطلاب المحددين إلى هنا', 'Déplacer ici')}</button></div>` : `<p class="hint">${L('Every student in your school is already in this class.', 'كل طلاب مدرستك في هذا الفصل بالفعل.', 'Tous les élèves sont déjà dans cette classe.')}</p>`}
  <h3 style="margin-top:16px">${L('New students by email', 'طلاب جدد بالبريد الإلكتروني', 'Nouveaux élèves par e-mail')}</h3>
  <p class="hint">${L('One per line: name, email. They join this class already approved when they sign up with that email.', 'طالب في كل سطر: الاسم، البريد. ينضمون إلى هذا الفصل معتمدين عند التسجيل بالبريد نفسه.', 'Un par ligne : nom, e-mail. Ils rejoignent cette classe, déjà approuvés, en s’inscrivant avec cet e-mail.')}</p>
  <textarea id="asNew" style="min-height:110px" placeholder="Aisha Khan, aisha@example.com"></textarea>
  <div class="row"><button class="secondary" onclick="inviteToClass()">${L('Add to the list', 'إضافة إلى القائمة', 'Ajouter à la liste')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>
  ${school && school.code ? `<p class="hint">${L('Then send them this link to sign up', 'ثم أرسلي لهم هذا الرابط للتسجيل', 'Puis envoyez-leur ce lien')}: <a href="#" onclick="copyText('${esc(joinUrl(school.code))}', this);return false">${esc(joinUrl(school.code))}</a></p>` : ''}`);
}
function asFilter(q) { q = String(q || '').toLowerCase().trim(); document.querySelectorAll('#asList label').forEach(el => { el.style.display = !q || el.dataset.k.includes(q) ? '' : 'none'; }); }
function moveChosen() {
  const ids = [...document.querySelectorAll('.asTick:checked')].map(x => x.value);
  if (!ids.length) return notify(L('Tick at least one student.', 'حدّدي طالباً واحداً على الأقل.', 'Cochez au moins un élève.'));
  const ap = document.getElementById('asApprove');
  moveStudents(ids, clsOpen.g, clsOpen.c, !!(ap && ap.checked));
}
async function inviteToClass() {
  const { g, c } = clsOpen, ok = [], bad = [];
  String(val('asNew')).split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((line, i) => { const [name, email] = line.split(/\t|,|;/).map(x => x.trim()); if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) bad.push(i + 1); else ok.push({ id: email.toLowerCase(), name: name.slice(0, 100) }); });
  if (bad.length) return notify(L(`Check lines ${bad.slice(0, 15).join(', ')}: each needs a name and an email.`, `راجعي الأسطر ${bad.slice(0, 15).join('، ')}: يلزم الاسم والبريد.`, `Vérifiez les lignes ${bad.slice(0, 15).join(', ')}.`));
  if (!ok.length) return;
  let done = 0;
  for (let i = 0; i < ok.length; i += 25) { const r = await Promise.allSettled(ok.slice(i, i + 25).map(x => F.setDoc(sdoc('invites', x.id), { name: x.name, role: 'student', grade: g, class: c, createdBy: uid(), createdAt: F.serverTimestamp() }))); r.forEach(x => { if (x.status === 'fulfilled') done++; }); }
  closeModal();
  notify(L(`${pl(done, 'student', 'students')} added to the list for ${g} · ${c}. They're approved as soon as they sign up with that email.`, `أضيف ${done} إلى قائمة ${g} · ${c}. يُعتمدون فور التسجيل بالبريد نفسه.`, `${done} ajoutés à la liste de ${g} · ${c}.`) + (done < ok.length ? ' ' + L(`${ok.length - done} failed.`, `تعذّر ${ok.length - done}.`, `${ok.length - done} échecs.`) : ''));
}
function inviteTeachers() {
  modal(`<h2>${L('Invite teachers', 'دعوة معلمين', 'Inviter des enseignants')}</h2>
  <p class="hint">${L('One per line: name, email. When they sign up with that email using your school code, they join as teachers already approved. Then give them their classes here.', 'معلم في كل سطر: الاسم، البريد. عندما يسجّلون بهذا البريد بكود مدرستك ينضمون معلمين معتمدين. ثم أسندي إليهم فصولهم من هنا.', 'Un par ligne : nom, e-mail. En s’inscrivant avec cet e-mail et le code de l’école, ils sont enseignants approuvés.')}</p>
  <textarea id="itList" style="min-height:120px" placeholder="Omar Hassan, omar@example.com"></textarea>
  <div class="row"><button onclick="saveTeacherInvites()">${L('Invite', 'دعوة', 'Inviter')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>
  ${school && school.code ? `<p class="hint">${L('Send them this link', 'أرسلي لهم هذا الرابط', 'Envoyez-leur ce lien')}: <a href="#" onclick="copyText('${esc(joinUrl(school.code))}', this);return false">${esc(joinUrl(school.code))}</a></p>` : ''}`);
}
async function saveTeacherInvites() {
  const ok = [], bad = [];
  String(val('itList')).split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((line, i) => { const [name, email] = line.split(/\t|,|;/).map(x => x.trim()); if (!name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email || '')) bad.push(i + 1); else ok.push({ id: email.toLowerCase(), name: name.slice(0, 100) }); });
  if (bad.length) return notify(L(`Check lines ${bad.slice(0, 15).join(', ')}: each needs a name and an email.`, `راجعي الأسطر ${bad.slice(0, 15).join('، ')}: يلزم الاسم والبريد.`, `Vérifiez les lignes ${bad.slice(0, 15).join(', ')}.`));
  if (!ok.length) return;
  let done = 0;
  const r = await Promise.allSettled(ok.slice(0, 100).map(x => F.setDoc(sdoc('invites', x.id), { name: x.name, role: 'teacher', grade: '', class: '', createdBy: uid(), createdAt: F.serverTimestamp() })));
  r.forEach(x => { if (x.status === 'fulfilled') done++; });
  if (done) logAct('invite teachers', `${done} teachers invited`);
  closeModal();
  notify(L(`${pl(done, 'teacher', 'teachers')} invited. Send them your school link: they're approved as soon as they sign up with that email.`, `تمت دعوة ${done} من المعلمين. أرسلي لهم رابط المدرسة، وسيُعتمدون فور التسجيل بالبريد نفسه.`, `${done} enseignants invités.`));
}
function newSubject() {
  const staff = staffPeople();
  modal(`<h2>${L('Add a subject to', 'إضافة مادة إلى', 'Ajouter une matière à')} ${esc(clsOpen.g)} · ${esc(clsOpen.c)}</h2>
  ${formInput(L('Subject', 'المادة', 'Matière'), 'nsTitle', '', 'text', `maxlength="120" placeholder="${L('Arabic Language', 'اللغة العربية', 'Langue arabe')}"`)}
  ${formSelect(L('Teacher', 'المعلم', 'Enseignant'), 'nsT', staff.map(u => u.id), (staff.find(u => u.role === 'teacher') || staff[0] || {}).id || '', id => staffName(staff.find(u => u.id === id)))}
  ${formSelect(L('Visible to students?', 'ظاهر للطلاب؟', 'Visible aux élèves ?'), 'nsPub', ['no', 'yes'], 'no', v => v === 'yes' ? L('Published', 'منشور', 'Publié') : L('Draft: the teacher publishes it when ready', 'مسودة: ينشرها المعلم عندما تكون جاهزة', 'Brouillon : l’enseignant publie'))}
  <div class="row"><button onclick="saveSubject()">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveSubject() {
  const title = val('nsTitle').trim(), tu = staffPeople().find(u => u.id === val('nsT'));
  if (!title) return notify(t('titleReq'));
  if (!tu) return notify(L('Choose a teacher.', 'اختاري معلماً.', 'Choisissez un enseignant.'));
  const { g, c } = clsOpen; closeModal();
  if (await guard(() => F.addDoc(scol('courses'), { title: title.slice(0, 120), description: '', skills: [], grade: g, class: c, published: val('nsPub') === 'yes', teacherId: tu.id, teacherName: String(tu.name || '').slice(0, 100), createdAt: F.serverTimestamp(), updatedBy: uid(), updatedAt: F.serverTimestamp() })))
    logAct('class staff', `${title} (${g} ${c}) → ${tu.name}`);
}
function editStaff(id) {
  const co = S.courses.find(x => x.id === id); if (!co) return;
  const staff = staffPeople(), co0 = co.coTeachers || [];
  const ids = staff.some(u => u.id === co.teacherId) ? staff.map(u => u.id) : [co.teacherId, ...staff.map(u => u.id)];
  const nm = id0 => { const u = staff.find(x => x.id === id0); return u ? staffName(u) : (co.teacherName || '—'); };
  modal(`<h2>${esc(co.title)}</h2><p class="hint">${esc(co.grade)} · ${esc(co.class)}</p>
  ${formSelect(L('Main teacher', 'المعلم الأساسي', 'Enseignant principal'), 'esMain', ids, co.teacherId, nm)}
  <div class="field"><span class="flabel">${L('Also teaching (up to 4)', 'يدرّس أيضاً (حتى ٤)', 'Co-enseignants (4 max)')}</span>
  ${staff.filter(u => u.role === 'teacher').map(u => `<label class="opt"><input type="checkbox" class="esCo" value="${esc(u.id)}" ${co0.includes(u.id) ? 'checked' : ''}> ${esc(u.name)}</label>`).join('') || `<p class="hint">—</p>`}
  <span class="hint">${L('They can teach, mark and take attendance in this subject. Only the main teacher and you change its settings.', 'يمكنهم التدريس والتصحيح وأخذ الحضور في هذه المادة. يغيّر إعداداتها المعلم الأساسي وأنتِ فقط.', 'Ils peuvent enseigner, corriger et faire l’appel. Seuls l’enseignant principal et vous changez les réglages.')}</span></div>
  <div class="row"><button onclick="saveStaff('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveStaff(id) {
  const co = S.courses.find(x => x.id === id); if (!co) return;
  const main = val('esMain'), mu = staffPeople().find(u => u.id === main);
  const coT = [...document.querySelectorAll('.esCo:checked')].map(x => x.value).filter(x => x !== main);
  if (coT.length > 4) return notify(L('Choose up to 4 more teachers.', 'اختاري حتى ٤ معلمين إضافيين.', '4 co-enseignants au plus.'));
  const d = { coTeachers: coT, updatedBy: uid(), updatedAt: F.serverTimestamp() };
  if (main !== co.teacherId && mu) { d.teacherId = main; d.teacherName = String(mu.name || '').slice(0, 100); }
  closeModal();
  if (await guard(() => F.updateDoc(sdoc('courses', id), d))) logAct('class staff', `${co.title} (${co.grade} ${co.class}): ${(mu || {}).name || co.teacherName}${coT.length ? ' + ' + coT.length : ''}`);
}
async function giveAllSubjects() {
  const tu = staffPeople().find(u => u.id === val('allT')); if (!tu) return;
  const cs = classCourses();
  ask(L(`Make ${tu.name} the main teacher of all ${cs.length} subjects in ${clsOpen.g} · ${clsOpen.c}?`, `جعل ${tu.name} المعلم الأساسي لكل المواد (${cs.length}) في ${clsOpen.g} · ${clsOpen.c}؟`, `${tu.name} devient enseignant principal des ${cs.length} matières ?`), async () => {
    const r = await Promise.allSettled(cs.map(co => F.updateDoc(sdoc('courses', co.id), { teacherId: tu.id, teacherName: String(tu.name || '').slice(0, 100), coTeachers: (co.coTeachers || []).filter(x => x !== tu.id), updatedBy: uid(), updatedAt: F.serverTimestamp() })));
    const n = r.filter(x => x.status === 'fulfilled').length;
    if (n) logAct('class staff', `${clsOpen.g} ${clsOpen.c}: all ${n} subjects → ${tu.name}`);
    if (n < cs.length) notify(t('writeErr'));
  });
}
function addSub() {
  const ts = staffPeople().filter(u => u.role === 'teacher'), cs = classCourses();
  if (!ts.length) return notify(L('No teachers have joined yet. Invite one first.', 'لم ينضم أي معلم بعد. ادعي معلماً أولاً.', 'Aucun enseignant inscrit. Invitez-en un.'));
  const d0 = localToday(), d1 = ymd(new Date(Date.now() + 4 * 864e5));
  modal(`<h2>${L('Add a substitute', 'إضافة معلم بديل', 'Ajouter un remplaçant')}</h2><p class="hint">${esc(clsOpen.g)} · ${esc(clsOpen.c)}</p>
  ${formSelect(L('Substitute', 'المعلم البديل', 'Remplaçant'), 'sbT', ts.map(u => u.id), ts[0].id, id => (ts.find(u => u.id === id) || {}).name)}
  <div class="formgrid">${formInput(L('First day', 'أول يوم', 'Premier jour'), 'sbFrom', d0, 'date')}${formInput(L('Last day', 'آخر يوم', 'Dernier jour'), 'sbTo', d1, 'date')}</div>
  <div class="field"><span class="flabel">${L('Subjects', 'المواد', 'Matières')}</span>${cs.map(co => `<label class="opt"><input type="checkbox" class="sbC" value="${esc(co.id)}" checked> ${esc(co.title)} <span class="hint" style="font-weight:400">${esc(co.teacherName || '')}</span></label>`).join('')}</div>
  <div class="field"><span class="flabel">${L('What they can do', 'ما يمكنه فعله', 'Ce qu’il peut faire')}</span>
  <label class="opt"><input type="radio" name="sbCan" value="teach" checked> <span><b>${subCanLabel('teach')}</b><span class="hint" style="display:block;font-weight:400">${L('Lessons, work, marking, attendance and live classes, like the class teacher.', 'الدروس والأعمال والتصحيح والحضور والحصص المباشرة، مثل معلم الفصل.', 'Leçons, devoirs, notes, appel et cours en direct.')}</span></span></label>
  <label class="opt"><input type="radio" name="sbCan" value="cover"> <span><b>${subCanLabel('cover')}</b><span class="hint" style="display:block;font-weight:400">${L('Live classes and attendance only. They can see the lessons and work but not change them or mark.', 'الحصص المباشرة والحضور فقط. يرى الدروس والأعمال لكن لا يغيّرها ولا يصحّح.', 'Cours en direct et appel seulement, sans noter ni modifier.')}</span></span></label></div>
  <p class="hint">${L('Their access to this class starts on the first day and ends by itself after the last day.', 'يبدأ وصوله إلى هذا الفصل في أول يوم وينتهي تلقائياً بعد آخر يوم.', 'Son accès commence le premier jour et se termine seul après le dernier.')}</p>
  <div class="row"><button onclick="saveSub()">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveSub() {
  const tu = staffPeople().find(u => u.id === val('sbT')), from = val('sbFrom'), to = val('sbTo');
  const ids = [...document.querySelectorAll('.sbC:checked')].map(x => x.value), can = (document.querySelector('input[name=sbCan]:checked') || {}).value === 'cover' ? 'cover' : 'teach';
  if (!tu) return;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to) || to < from) return notify(L('Check the dates: the last day can’t be before the first.', 'راجعي التاريخين: لا يمكن أن يسبق آخر يوم أول يوم.', 'Vérifiez les dates.'));
  if (to < localToday()) return notify(L('The last day has already passed.', 'آخر يوم قد مضى بالفعل.', 'Le dernier jour est déjà passé.'));
  if ((new Date(to) - new Date(from)) / 864e5 > 366) return notify(L('Choose up to one year.', 'اختاري مدة لا تتجاوز سنة.', 'Un an au plus.'));
  if (!ids.length) return notify(L('Tick at least one subject.', 'حدّدي مادة واحدة على الأقل.', 'Cochez au moins une matière.'));
  const [y0, m0, d0] = from.split('-').map(Number), [y1, m1, d1] = to.split('-').map(Number);
  const entry = { name: String(tu.name || '').slice(0, 100), from: new Date(y0, m0 - 1, d0), until: new Date(y1, m1 - 1, d1 + 1), can, by: uid() };
  const cs = S.courses.filter(c => ids.includes(c.id));
  if (cs.some(c => Object.keys(cleanSubs(c.subs)).filter(k => k !== tu.id).length >= 6)) return notify(L('A subject can have up to 6 substitutes at once. End one first.', 'يمكن أن يكون للمادة حتى ٦ بدلاء في وقت واحد. أنهي أحدهم أولاً.', '6 remplaçants au plus par matière.'));
  closeModal();
  const r = await Promise.allSettled(cs.map(c => F.updateDoc(sdoc('courses', c.id), { subs: { ...cleanSubs(c.subs), [tu.id]: entry }, updatedBy: uid(), updatedAt: F.serverTimestamp() })));
  const n = r.filter(x => x.status === 'fulfilled').length;
  if (n) logAct('substitute', `${tu.name}: ${clsOpen.g} ${clsOpen.c}, ${n} subjects, ${from} to ${to} (${can})`);
  notify(n === cs.length ? L(`${tu.name} is the substitute for ${pl(n, 'subject', 'subjects')} from ${fmtDate(from)} to ${fmtDate(to)}.`, `${tu.name} بديل في ${n} من المواد من ${fmtDate(from)} إلى ${fmtDate(to)}.`, `${tu.name} remplace dans ${n} matières du ${fmtDate(from)} au ${fmtDate(to)}.`) : t('writeErr'));
}
function endSub(tid) {
  const cs = classCourses().filter(c => (c.subs || {})[tid]), s = cs.length ? cs[0].subs[tid] : null; if (!s) return;
  ask(L(`End ${s.name}'s substitute access in ${clsOpen.g} · ${clsOpen.c} now?`, `إنهاء وصول ${s.name} البديل في ${clsOpen.g} · ${clsOpen.c} الآن؟`, `Terminer le remplacement de ${s.name} maintenant ?`), async () => {
    const r = await Promise.allSettled(cs.map(c => { const m = cleanSubs(c.subs); delete m[tid]; return F.updateDoc(sdoc('courses', c.id), { subs: m, updatedBy: uid(), updatedAt: F.serverTimestamp() }); }));
    if (r.some(x => x.status === 'fulfilled')) logAct('substitute', `${s.name}: ended in ${clsOpen.g} ${clsOpen.c}`);
    if (r.some(x => x.status !== 'fulfilled')) notify(t('writeErr'));
  });
}

/* ---------- privacy and records: activity log, deleting a person, parent consent, closing the school ---------- */
function logAct(action, detail) {
  if (!me || !sid() || !['admin', 'teacher', 'rep'].includes(me.role)) return;
  F.addDoc(scol('log'), { by: uid(), byName: String(me.name || '').slice(0, 100), action: String(action).slice(0, 40), detail: String(detail || '').slice(0, 300), at: F.serverTimestamp() }).catch(e => console.warn('log', e));
}
async function deletePerson(id) {
  const u = S.users.find(x => x.id === id); if (!u || id === uid()) return;
  ask(L(`Delete ${u.name} and all their records in this school? This can't be undone.`, `حذف ${u.name} وكل سجلاته في هذه المدرسة؟ لا يمكن التراجع.`, `Supprimer ${u.name} et tous ses dossiers ? Action définitive.`), async () => {
    modal(`<p role="status">${L('Deleting…', 'جارٍ الحذف…', 'Suppression…')}</p>`);
    let n = 0;
    const byField = async (coll, field) => { const q = await F.getDocs(F.query(scol(coll), F.where(field, '==', id))); for (const d of q.docs) { await F.deleteDoc(d.ref); n++; } };
    try {
      for (const c of ['submissions', 'exceptionNotes', 'attendance', 'joins', 'participation', 'partScores', 'comments']) await byField(c, 'studentId');
      await byField('hours', 'staffId');
      for (const [c, k] of [['records', id], ['presence', id], ['consents', id], ['staffPay', id]]) { try { await F.deleteDoc(sdoc(c, k)); } catch (e) {} }
      if (u.email && !isUserAcct(u.email)) { try { await F.deleteDoc(sdoc('invites', String(u.email).toLowerCase())); } catch (e) {} }
      await F.deleteDoc(F.doc(fb.fs, 'users', id));
      logAct('delete person', `${u.name} (${roleLabel(u.role)}), ${n} records`);
      closeModal(); notify(L(`${u.name} and ${n} records were deleted.`, `حُذف ${u.name} و${n} سجلاً.`, `${u.name} et ${n} dossiers supprimés.`));
    } catch (e) { console.warn(e); closeModal(); notify(t('writeErr')); }
  });
}
// Parent consent (version names the wording the parent agreed to)
const CONSENT_V = '2026-12';
const consentText = name => L(`I agree that ${name}'s school may keep ${name}'s name, class, work, marks, attendance and messages in Pathways LMS to teach and report on ${name}'s learning. The school decides how this data is used, it is stored on Google's servers outside Egypt, and I can withdraw my consent by asking the school.`,
  `أوافق على أن تحفظ مدرسة ${name} اسمه وفصله وأعماله ودرجاته وحضوره ورسائله في Pathways LMS لتعليمه وإعداد تقارير تعلّمه. المدرسة هي التي تقرر كيفية استخدام هذه البيانات، وهي محفوظة على خوادم Google خارج مصر، ويمكنني سحب موافقتي بطلب ذلك من المدرسة.`,
  `J’accepte que l’école de ${name} conserve son nom, sa classe, ses travaux, notes, présences et messages dans Pathways LMS pour son apprentissage. L’école décide de leur usage ; ils sont stockés sur les serveurs de Google hors d’Égypte ; je peux retirer mon consentement auprès de l’école.`);
let S_consent = {};
function loadConsent(kid) {
  if (S_consent[kid] !== undefined) return;
  S_consent[kid] = null;
  F.getDoc(sdoc('consents', kid)).then(d => { S_consent[kid] = d.exists() ? d.data() : false; softRender(); }).catch(() => { S_consent[kid] = 'err'; });
}
function consentPanel(k) {
  loadConsent(k.id); const c = S_consent[k.id];
  if (c === null || c === 'err') return '';
  if (c) return `<p class="hint">✓ ${L('You gave consent for your child’s data on', 'وافقتِ على حفظ بيانات طفلك في', 'Consentement donné le')} ${c.at && c.at.toDate ? fmtDate(c.at.toDate().toISOString().slice(0, 10)) : ''}. <a href="#" onclick="withdrawConsent('${esc(k.id)}');return false">${L('Withdraw', 'سحب الموافقة', 'Retirer')}</a></p>`;
  return `<div class="notice" role="region" aria-label="${L('Consent', 'الموافقة', 'Consentement')}"><b>${L('Your consent is needed', 'نحتاج موافقتك', 'Votre consentement est demandé')}</b><p>${esc(consentText(k.name))}</p><button onclick="giveConsent('${esc(k.id)}')">${L('I agree', 'أوافق', 'J’accepte')}</button></div>`;
}
async function giveConsent(kid) {
  const k = S.kids[kid]; if (!k) return;
  if (await guard(() => F.setDoc(sdoc('consents', kid), { studentId: kid, studentName: String(k.name || '').slice(0, 100), by: uid(), byName: String(me.name || '').slice(0, 100), method: 'app', version: CONSENT_V, at: F.serverTimestamp() }))) { delete S_consent[kid]; render(); }
}
function withdrawConsent(kid) { ask(L('Withdraw your consent? The school will be told and may need to stop using your child’s account.', 'سحب موافقتك؟ ستُبلَّغ المدرسة وقد تحتاج إلى إيقاف حساب طفلك.', 'Retirer votre consentement ?'), async () => { if (await guard(() => F.deleteDoc(sdoc('consents', kid)))) { delete S_consent[kid]; render(); } }); }
let consentList = null;
async function loadConsentList() { try { const q = await F.getDocs(scol('consents')); consentList = q.docs.map(d => d.data()); } catch (e) { consentList = []; } render(); }
function consentAdminPanel() {
  if (uniMode()) return '';
  const students = S.users.filter(u => u.role === 'student');
  const have = consentList ? new Map(consentList.map(c => [c.studentId, c])) : null;
  const missing = have ? students.filter(s => !have.has(s.id)) : [];
  return `<div class="panel"><h2>${L('Parent consent', 'موافقة أولياء الأمور', 'Consentement des parents')}</h2><p class="hint">${L('Egypt’s data law asks for a parent’s written consent before keeping data on children under 15. Linked parents can agree in the app; you can record consent you received on paper.', 'يشترط قانون حماية البيانات في مصر موافقة مكتوبة من ولي الأمر قبل حفظ بيانات الأطفال تحت ١٥ سنة. يمكن لولي الأمر المرتبط الموافقة في التطبيق، ويمكنك تسجيل الموافقات الورقية.', 'La loi égyptienne demande le consentement écrit d’un parent avant 15 ans.')}</p>
  ${!have ? `<button class="secondary" onclick="loadConsentList()">${L('Show consent list', 'عرض قائمة الموافقات', 'Voir la liste')}</button>` : `<p><b>${students.length - missing.length}</b> / ${students.length} ${L('students have consent recorded', 'طالباً لديهم موافقة مسجلة', 'élèves avec consentement')}</p>
  ${missing.length ? `<div class="formgrid">${formSelect(L('Record paper consent for', 'تسجيل موافقة ورقية لـ', 'Consentement papier pour'), 'pcStu', missing.map(s => s.id), missing[0].id, v => (students.find(s => s.id === v) || {}).name || v)}</div><button onclick="paperConsent()">${L('Record consent received', 'تسجيل استلام الموافقة', 'Enregistrer')}</button>` : ''}
  <button class="secondary" onclick="exportConsents()">⬇ ${L('Download as a spreadsheet (CSV)', 'تنزيل كجدول (CSV)', 'Télécharger (CSV)')}</button>`}</div>`;
}
async function paperConsent() {
  const id = val('pcStu'), s0 = S.users.find(u => u.id === id); if (!s0) return;
  if (await guard(() => F.setDoc(sdoc('consents', id), { studentId: id, studentName: String(s0.name).slice(0, 100), by: uid(), byName: String(me.name || '').slice(0, 100), method: 'paper', version: CONSENT_V, at: F.serverTimestamp() }))) { logAct('consent', `paper consent recorded for ${s0.name}`); loadConsentList(); }
}
function exportConsents() {
  const have = new Map((consentList || []).map(c => [c.studentId, c]));
  const rows = [['Student', 'Grade', 'Class', 'Consent', 'How', 'Given by', 'Date', 'Wording version']].concat(S.users.filter(u => u.role === 'student').map(s => { const c = have.get(s.id); return [s.name, s.grade, s.class, c ? 'yes' : 'no', c ? c.method : '', c ? c.byName : '', c && c.at && c.at.toDate ? c.at.toDate().toISOString().slice(0, 10) : '', c ? c.version : '']; }));
  download('pathways-consent-' + today() + '.csv', rows.map(r => r.map(x => '"' + String(x ?? '').replace(/"/g, '""') + '"').join(',')).join('\n'), 'text/csv');
}
let logRows = null;
async function loadLog() { try { const q = await F.getDocs(F.query(scol('log'), F.orderBy('at', 'desc'), F.limit(100))); logRows = q.docs.map(d => d.data()); } catch (e) { console.warn(e); logRows = []; } render(); }
function logPanel() {
  return `<div class="panel"><h2>${L('Activity log', 'سجل النشاط', 'Journal d’activité')}</h2><p class="hint">${L('Who changed roles, approvals, school settings, grading rules and marks, and who deleted records. Only school admins see it, and nobody can edit it.', 'من غيّر الأدوار والموافقات وإعدادات المدرسة وقواعد الدرجات والدرجات، ومن حذف سجلات. يراه مديرو المدرسة فقط، ولا يمكن لأحد تعديله.', 'Qui a changé les rôles, validations, réglages, notes, et qui a supprimé des dossiers.')}</p>
  ${logRows === null ? `<button class="secondary" onclick="loadLog()">${L('Show the last 100 changes', 'عرض آخر ١٠٠ تغيير', 'Voir les 100 derniers')}</button>` : logRows.length ? `<div class="scroll"><table><thead><tr><th>${L('When', 'متى', 'Quand')}</th><th>${L('Who', 'من', 'Qui')}</th><th>${L('What', 'ماذا', 'Quoi')}</th></tr></thead><tbody>${logRows.map(r => `<tr><td>${r.at && r.at.toDate ? esc(r.at.toDate().toLocaleString(lang)) : ''}</td><td>${esc(r.byName)}</td><td><b>${esc(r.action)}</b> ${esc(r.detail)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="hint">—</p>`}</div>`;
}
function closePanel() {
  return `<div class="panel"><h2>${L('Close the school account', 'إغلاق حساب المدرسة', 'Fermer le compte de l’école')}</h2><p class="hint">${L('Your school owns its data. To leave Pathways, download the full backup first, then delete every record: courses, work, marks, attendance, messages, members and the school itself.', 'بيانات مدرستك ملك لها. لمغادرة Pathways نزّلي النسخة الاحتياطية الكاملة أولاً، ثم احذفي كل السجلات: المقررات والأعمال والدرجات والحضور والرسائل والأعضاء والمدرسة نفسها.', 'Vos données vous appartiennent. Téléchargez la sauvegarde, puis supprimez tout.')}</p>
  <details><summary>${L('Delete the whole school', 'حذف المدرسة بالكامل', 'Supprimer toute l’école')}</summary>${formInput(L('Type the school name to confirm', 'اكتبي اسم المدرسة للتأكيد', 'Tapez le nom de l’école'), 'closeName', '', 'text', 'autocomplete="off"')}<button class="warn" onclick="closeSchool()">${L('Delete everything for good', 'حذف كل شيء نهائياً', 'Tout supprimer définitivement')}</button></details></div>`;
}
const SCHOOL_COLLS = ['issues', 'meetings', 'checks', 'courses', 'lessons', 'assignments', 'answerKeys', 'submissions', 'exceptionNotes', 'usage', 'attendance', 'timetable', 'rooms', 'knocks', 'presence', 'recordings', 'joins', 'participation', 'partScores', 'comments', 'records', 'news', 'invites', 'messages', 'studentCodes', 'consents', 'log', 'hours', 'workTypes', 'staffPay'];
async function closeSchool() {
  if (val('closeName').trim() !== String(school.name).trim()) return notify(L('The name does not match.', 'الاسم غير مطابق.', 'Le nom ne correspond pas.'));
  ask(L('Delete every record of this school for good? Members lose access at once.', 'حذف كل سجلات هذه المدرسة نهائياً؟ يفقد الأعضاء الوصول فوراً.', 'Tout supprimer définitivement ?'), async () => {
    const s0 = sid(), code = school.code;
    modal(`<p role="status" id="closeProg">${L('Deleting…', 'جارٍ الحذف…', 'Suppression…')}</p>`);
    const prog = m => { const e = document.getElementById('closeProg'); if (e) e.textContent = m; };
    try {
      stopData();
      await F.updateDoc(F.doc(fb.fs, 'schools', s0), { closing: true, closingAt: F.serverTimestamp() });
      let n = 0;
      for (const c of SCHOOL_COLLS) {
        for (;;) {
          const q = await F.getDocs(F.query(F.collection(fb.fs, 'schools', s0, c), F.limit(200)));
          if (q.empty) break;
          for (const d of q.docs) {
            if (c === 'files') continue;
            await F.deleteDoc(d.ref); n++; if (n % 25 === 0) prog(L(`Deleted ${n} records…`, `حُذف ${n} سجلاً…`, `${n} supprimés…`));
          }
          if (q.size < 200) break;
        }
      }
      const fq = await F.getDocs(F.collection(fb.fs, 'schools', s0, 'files'));
      for (const f of fq.docs) { const parts = await F.getDocs(F.collection(fb.fs, 'schools', s0, 'files', f.id, 'parts')); for (const p0 of parts.docs) { await F.deleteDoc(p0.ref); n++; } await F.deleteDoc(f.ref); n++; }
      const us = await F.getDocs(F.query(F.collection(fb.fs, 'users'), F.where('schoolId', '==', s0)));
      for (const u of us.docs) if (u.id !== uid()) { await F.deleteDoc(u.ref); n++; }
      try { await F.deleteDoc(F.doc(fb.fs, 'schoolCodes', code)); } catch (e) {}
      try { await F.deleteDoc(F.doc(fb.fs, 'directory', s0)); } catch (e) {}
      const b = F.writeBatch(fb.fs); b.delete(F.doc(fb.fs, 'schools', s0)); b.delete(F.doc(fb.fs, 'users', uid())); await b.commit();
      closeModal(); notify(L(`The school and ${n} records were deleted. You can sign out now.`, `حُذفت المدرسة و${n} سجلاً. يمكنك تسجيل الخروج الآن.`, `École et ${n} dossiers supprimés.`));
    } catch (e) { console.warn(e); closeModal(); notify(L('Deleting stopped part-way (perhaps the daily free limit). Press the button again tomorrow to finish; nothing deleted comes back.', 'توقف الحذف في منتصفه (ربما بسبب الحد اليومي المجاني). اضغطي الزر مرة أخرى غداً لإكماله.', 'Suppression interrompue ; recommencez demain pour terminer.')); }
  });
}

/* ---------- recitation and speaking hand-ins ---------- */
// Students record in the browser; the clip is kept in the school's own database (free plan, up to 5 MB, about 20 minutes
// at the low voice quality used here). The teacher listens and marks each word of the passage.
const REC_MAX_MIN = 10;
let recState = { blob: null, url: '', on: false, mr: null, chunks: [], started: 0, timer: null, aid: '' };
function recBox(a, locked) {
  if (locked) return '';
  const st = recState.aid === a.id ? recState : { blob: null, on: false };
  return `<div class="field"><span class="flabel">🎙 ${L('Your recording', 'تسجيلك', 'Votre enregistrement')}</span>
  ${st.on ? `<div class="notice" role="status">● ${L('Recording…', 'جارٍ التسجيل…', 'Enregistrement…')} <b id="recClock">0:00</b></div><button class="warn" onclick="recStop()">■ ${L('Stop', 'إيقاف', 'Arrêter')}</button>`
    : st.blob ? `<audio controls src="${esc(st.url)}" style="width:100%"></audio><div class="row"><button class="secondary" onclick="recStart('${esc(a.id)}')">↻ ${L('Record again', 'سجّلي مرة أخرى', 'Recommencer')}</button></div><p class="hint">${L('Listen, then press Submit to hand it in.', 'استمعي ثم اضغطي «تسليم».', 'Écoutez, puis Rendre.')}</p>`
    : `<button onclick="recStart('${esc(a.id)}')">● ${L('Start recording', 'ابدئي التسجيل', 'Enregistrer')}</button><p class="hint">${L(`Up to ${REC_MAX_MIN} minutes. Your browser will ask to use the microphone.`, `حتى ${REC_MAX_MIN} دقائق. سيطلب المتصفح استخدام الميكروفون.`, `Jusqu’à ${REC_MAX_MIN} minutes.`)}</p>`}</div>`;
}
async function recStart(aid) {
  if (!navigator.mediaDevices || !window.MediaRecorder) return notify(L('This browser cannot record. Try Chrome, Edge or Safari on a phone or computer.', 'هذا المتصفح لا يسجّل. جرّبي كروم أو إيدج أو سفاري.', 'Ce navigateur ne peut pas enregistrer.'));
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true } });
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(x => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(x)) || '';
    const mr = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
    if (recState.url) URL.revokeObjectURL(recState.url);
    recState = { blob: null, url: '', on: true, mr, chunks: [], started: Date.now(), timer: null, aid };
    mr.ondataavailable = e => { if (e.data && e.data.size) recState.chunks.push(e.data); };
    mr.onstop = () => { stream.getTracks().forEach(t0 => t0.stop()); clearInterval(recState.timer); const b = new Blob(recState.chunks, { type: mr.mimeType || 'audio/webm' }); recState.blob = b; recState.url = URL.createObjectURL(b); recState.on = false; render(); };
    mr.start(1000);
    recState.timer = setInterval(() => { const s = Math.floor((Date.now() - recState.started) / 1000), el = document.getElementById('recClock'); if (el) el.textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); if (s >= REC_MAX_MIN * 60) recStop(); }, 500);
    render();
  } catch (e) { console.warn(e); notify(L('The microphone could not be used. Allow it in the browser and try again.', 'تعذّر استخدام الميكروفون. اسمحي به في المتصفح ثم حاولي مرة أخرى.', 'Micro indisponible. Autorisez-le puis réessayez.')); }
}
function recStop() { if (recState.mr && recState.mr.state !== 'inactive') recState.mr.stop(); }
// Word marks: 0 right, 1 mistake, 2 tajweed or pronunciation, 3 left out.
const WMARK = () => [[L('Right', 'صحيح', 'Juste'), ''], [L('Mistake', 'خطأ', 'Erreur'), 'w1'], [L('Tajweed or pronunciation', 'تجويد أو نطق', 'Tajwid ou prononciation'), 'w2'], [L('Left out', 'محذوف', 'Oublié'), 'w3']];
const wordsOf = t0 => String(t0 || '').split(/\s+/).filter(Boolean).slice(0, 600);
function wordStats(a, marks) {
  const ws = wordsOf(a.reciteText), m = marks || {}, n = ws.length; let c1 = 0, c2 = 0, c3 = 0;
  ws.forEach((_, i) => { const v = Number(m[i]) || 0; if (v === 1) c1++; else if (v === 2) c2++; else if (v === 3) c3++; });
  const right = n - c1 - c3 - c2 * 0.5; // a tajweed slip counts half
  return { n, c1, c2, c3, pct: n ? Math.max(0, Math.round(right / n * 100)) : null };
}
function wordsView(a, marks, editable) {
  const ws = wordsOf(a.reciteText); if (!ws.length) return '';
  const m = marks || {}, cls = WMARK();
  return `<div class="recite" dir="auto">${ws.map((w0, i) => editable ? `<button type="button" class="wd ${cls[Number(m[i]) || 0][1]}" data-i="${i}" data-v="${Number(m[i]) || 0}" aria-label="${esc(w0)}: ${esc(cls[Number(m[i]) || 0][0])}" onclick="wordTap(this)">${esc(w0)}</button>` : `<span class="wd ${cls[Number(m[i]) || 0][1]}" title="${esc(cls[Number(m[i]) || 0][0])}">${esc(w0)}</span>`).join(' ')}</div>
  <p class="hint">${cls.slice(1).map(([n0, c]) => `<span class="wd ${c}">${n0}</span>`).join(' ')}</p>`;
}
function wordTap(btn) { const v = (Number(btn.dataset.v) + 1) % 4, cls = WMARK(); btn.dataset.v = v; btn.className = 'wd ' + cls[v][1]; btn.setAttribute('aria-label', btn.textContent + ': ' + cls[v][0]); const st = document.getElementById('wStats'); if (st) { const marks = {}; document.querySelectorAll('.recite .wd[data-i]').forEach(b => { if (Number(b.dataset.v)) marks[b.dataset.i] = Number(b.dataset.v); }); st.textContent = statLine(wordStats(S.assignments.find(x => x.id === wordFor.aid), marks)); } }
const statLine = s => L(`Accuracy ${s.pct}% · ${s.c1} mistakes · ${s.c2} tajweed · ${s.c3} left out`, `الدقة ${s.pct}% · ${s.c1} أخطاء · ${s.c2} تجويد · ${s.c3} محذوف`, `Exactitude ${s.pct} % · ${s.c1} erreurs · ${s.c2} tajwid · ${s.c3} oubliés`);
let wordFor = { aid: '', sid: '' };
async function openWordMarking(aid, studentId) {
  const a = S.assignments.find(x => x.id === aid), st = (S.students.find(u => u.id === studentId) || {});
  if (!a) return; wordFor = { aid, sid: studentId };
  let sub = subFor(aid, studentId);
  if (!sub) { try { const d0 = await F.getDoc(sdoc('submissions', aid + '_' + studentId)); if (d0.exists()) sub = { id: d0.id, ...d0.data() }; } catch (e) {} }
  modal(`<h2>${esc(st.name || '')} · ${esc(a.title)}</h2><div id="wAudio">${sub && sub.file && sub.file.dbId ? `<p class="hint">${L('Loading the recording…', 'جارٍ تحميل التسجيل…', 'Chargement…')}</p>` : `<p class="hint">${L('No recording handed in. You can still mark a recitation heard in class.', 'لم يُسلَّم تسجيل. يمكنك مع ذلك تقييم تلاوة سمعتِها في الفصل.', 'Aucun enregistrement.')}</p>`}</div>
  <p class="hint">${L('Tap a word to mark it: once for a mistake, twice for tajweed or pronunciation, three times if it was left out.', 'اضغطي على الكلمة: مرة للخطأ، ومرتين للتجويد أو النطق، وثلاث مرات إن حُذفت.', 'Touchez un mot : une fois erreur, deux fois tajwid, trois fois oublié.')}</p>
  ${wordsView(a, sub && sub.words, true)}<p><b id="wStats">${statLine(wordStats(a, sub && sub.words))}</b></p>
  ${formInput(L('Comment', 'ملاحظة', 'Commentaire'), 'wFb', sub ? String(sub.feedback || '').split(' ⟡ ')[0] : '', 'text', 'maxlength="600"')}
  <div class="row"><button onclick="saveWordMarks()">${L('Save mark', 'حفظ الدرجة', 'Enregistrer')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
  if (sub && sub.file && sub.file.dbId) {
    try {
      const m = await F.getDoc(sdoc('files', sub.file.dbId)), x = m.data(), parts = [];
      for (let i = 0; i < x.n; i++) { const p = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'files', sub.file.dbId, 'parts', String(i))); const b = atob(p.data().d); const u = new Uint8Array(b.length); for (let j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); parts.push(u); }
      const el = document.getElementById('wAudio'); if (el) el.innerHTML = `<audio controls style="width:100%" src="${URL.createObjectURL(new Blob(parts, { type: x.type }))}"></audio>`;
    } catch (e) { const el = document.getElementById('wAudio'); if (el) el.innerHTML = `<p class="hint">${L('The recording could not be loaded.', 'تعذّر تحميل التسجيل.', 'Enregistrement introuvable.')}</p>`; }
  }
}
async function saveWordMarks() {
  const { aid, sid: studentId } = wordFor, a = S.assignments.find(x => x.id === aid); if (!a) return;
  const words = {}; document.querySelectorAll('.recite .wd[data-i]').forEach(b => { if (Number(b.dataset.v)) words[b.dataset.i] = Number(b.dataset.v); });
  const s0 = wordStats(a, words), own = val('wFb').trim();
  const score = s0.pct === null ? 0 : Math.round(s0.pct / 100 * (a.points || 0) * 10) / 10;
  let sub = subFor(aid, studentId); const st = rosterFor(a.grade, a.class).find(x => x.id === studentId) || {};
  if (!sub) { try { const d0 = await F.getDoc(sdoc('submissions', aid + '_' + studentId)); if (d0.exists()) sub = d0.data(); } catch (e) {} }
  const d = { words, score, feedback: ((own ? own + ' ⟡ ' : '') + statLine(s0)).slice(0, 1000), status: 'marked', markedBy: uid(), markedAt: F.serverTimestamp() };
  closeModal();
  await guard(() => sub ? F.updateDoc(sdoc('submissions', aid + '_' + studentId), d)
    : F.setDoc(sdoc('submissions', aid + '_' + studentId), { ...d, assignmentId: aid, courseId: a.courseId, studentId, studentName: st.name || '', grade: a.grade, class: a.class, dueKey: a.dueKey || dueKeyOf(a.due), text: '', link: '' }));
}

/* ---------- reminders outside the app ---------- */
// A weekly email summary (due this week, missing, new marks) for parents and students who switch it on.
// It is sent by a free weekly job on the Pathways team's own Google account (tools/weekly-digest.gs).
function digestPanel() {
  if (!['parent', 'student', 'teacher'].includes(me.role) || isUserAcct(authUser.email)) return '';
  return `<div class="panel"><h2>📧 ${L('Weekly email', 'رسالة أسبوعية بالبريد', 'E-mail hebdomadaire')}</h2><p class="hint">${me.role === 'teacher' ? L('Every Sunday: work waiting for you to mark and students who may need a word.', 'كل أحد: الأعمال التي تنتظر التصحيح والطلاب الذين قد يحتاجون كلمة منكِ.', 'Chaque dimanche : travaux à corriger et élèves à suivre.') : L('Every Sunday: work due this week, anything missing and new marks.', 'كل أحد: الأعمال المطلوبة هذا الأسبوع وما لم يُسلَّم والدرجات الجديدة.', 'Chaque dimanche : travaux de la semaine, manquants et nouvelles notes.')} ${L('Sent to', 'تُرسل إلى', 'Envoyé à')} ${esc(authUser.email)}.</p>
  <label class="opt"><input type="checkbox" id="acDigest" ${me.digest ? 'checked' : ''} onchange="setDigest(this.checked)"> ${L('Send me the weekly email', 'أرسلوا لي الرسالة الأسبوعية', 'M’envoyer l’e-mail hebdomadaire')}</label></div>`;
}
async function setDigest(on) { if (await guard(() => F.updateDoc(F.doc(fb.fs, 'users', uid()), { digest: !!on }))) notify(t('saved')); }

/* ---------- follow-up list and translation ---------- */
// Translate a message or announcement in Google Translate (opens only when the reader presses it).
const trLink = text => `<a class="hint no-print" href="https://translate.google.com/?sl=auto&tl=${lang}&op=translate&text=${encodeURIComponent(String(text || '').slice(0, 4000))}" target="_blank" rel="noopener">🌐 ${L('Translate', 'ترجمة', 'Traduire')}</a>`;
// Each time a teacher or the admin opens Home, Pathways checks their classes for students who may need a nudge:
// two or more missing pieces of work, a course mark under 50%, or no sign-in for 7 days.
// Home has no copy of every hand-in (teachers load them one course at a time to keep database reads low), so
// "missing" is counted on the server: one small count per student and course, kept for two hours on this device,
// and counted again as soon as a new hand-in arrives. When a course's hand-ins are on screen, the exact list is used.
// A low course mark comes only from a full copy of the course's hand-ins (the last time the teacher opened it).
const FU_TTL = 2 * 3600e3, FU_LOW_TTL = 7 * 864e5;
let fuStore = null, fuBusy = false, fuFailAt = 0;
function fuData() {
  if (fuStore && fuStore.u === uid()) return fuStore;
  let d = null; try { d = JSON.parse(localStorage.getItem('roots-fu-' + uid()) || 'null'); } catch (e) {}
  fuStore = d && d.u === uid() ? d : { u: uid(), miss: {}, low: {} };
  fuStore.miss = fuStore.miss || {}; fuStore.low = fuStore.low || {};
  return fuStore;
}
function fuSave() { try { localStorage.setItem('roots-fu-' + uid(), JSON.stringify(fuStore)); } catch (e) {} }
const fuPastDue = (as, asOf) => as.filter(a => a.published !== false && a.due && asOf > a.due).map(a => a.id).sort();
const fuToMark = cid => (S.toMark || []).filter(x => x.courseId === cid).map(x => x.id).sort();
const fuExact = cid => subsKey.startsWith('c:' + cid + '|');
function fuToMarkReady() { const n = Math.ceil(S.courses.filter(c => teachesCourse(c, true)).length / 30); return Object.keys(workParts.m).length >= n; }
// Is the saved count for this course still right? Same past-due work, fresh, and no hand-in arrived since.
function fuFresh(e, ids, cid) {
  if (!e || e.ids !== ids.join(',') || Date.now() - e.at > FU_TTL) return false;
  const seen = new Set(e.tm || []); return fuToMark(cid).every(id => seen.has(id));
}
async function countFollowUps() {
  if (fuBusy || !canTeach() || !fuToMarkReady() || Date.now() - fuFailAt < 10 * 60e3) return;
  const d = fuData(), asOf = today(), jobs = [];
  for (const c of myCourses()) {
    if (fuExact(c.id)) continue;
    const ids = fuPastDue(S.assignments.filter(a => a.courseId === c.id), asOf), roster = rosterFor(c.grade, c.class);
    if (!ids.length || !roster.length || fuFresh(d.miss[c.id], ids, c.id)) continue;
    jobs.push({ c, ids, roster, tm: fuToMark(c.id) });
  }
  if (!jobs.length) return;
  fuBusy = true;
  try {
    for (const j of jobs) {
      const miss = {};
      await Promise.all(j.roster.map(async s0 => {
        let got = 0;
        for (let i = 0; i < j.ids.length; i += 30) {
          const q = F.query(scol('submissions'), F.where('studentId', '==', s0.id), F.where('assignmentId', 'in', j.ids.slice(i, i + 30)));
          got += (await F.getCountFromServer(q)).data().count;
        }
        miss[s0.id] = Math.max(0, j.ids.length - got);
      }));
      d.miss[j.c.id] = { ids: j.ids.join(','), at: Date.now(), tm: j.tm, by: miss };
    }
    fuSave();
  } catch (e) { console.warn('follow-up counts', e); fuFailAt = Date.now(); fuBusy = false; return; }
  fuBusy = false;
  softRender();
}
// With the course's hand-ins on screen, save the exact results so Home can use them later.
function fuFromExact(c, as, asOf, w) {
  const d = fuData(), ids = fuPastDue(as, asOf), by = {}, low = {};
  for (const s0 of rosterFor(c.grade, c.class)) {
    const r = G.courseResult(as, S.subs.filter(x => x.studentId === s0.id && x.courseId === c.id), { asOf, weights: w });
    by[s0.id] = r.missing; if (r.pct !== null && r.marked >= 2) low[s0.id] = r.pct;
  }
  const prev = d.miss[c.id], prevLow = d.low[c.id], next = { ids: ids.join(','), at: Date.now(), tm: fuToMark(c.id), by };
  const same = prev && prev.ids === next.ids && JSON.stringify(prev.by) === JSON.stringify(by) && prevLow && JSON.stringify(prevLow.by) === JSON.stringify(low) && Date.now() - prev.at < FU_TTL / 2;
  if (!same) { d.miss[c.id] = next; d.low[c.id] = { at: Date.now(), by: low }; fuSave(); }
}
function followUps() {
  if (!canTeach()) return [];
  const out = [], asOf = today(), weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), d = fuData();
  let need = false;
  for (const c of myCourses()) {
    const as = S.assignments.filter(a => a.courseId === c.id), w = G.weightsFor(c, school);
    if (fuExact(c.id)) fuFromExact(c, as, asOf, w);
    const ids = fuPastDue(as, asOf), e = d.miss[c.id], okMiss = !ids.length || fuFresh(e, ids, c.id);
    if (!okMiss) need = true;
    const low = d.low[c.id] && Date.now() - d.low[c.id].at < FU_LOW_TTL ? d.low[c.id].by : {};
    for (const s0 of rosterFor(c.grade, c.class)) {
      const why = [], missing = ids.length && okMiss && e ? (e.by[s0.id] || 0) : 0, pct = low[s0.id];
      if (missing >= 2) why.push(['missing', L(`${missing} pieces of work missing in ${c.title}`, `${missing} أعمال لم تُسلَّم في ${c.title}`, `${missing} travaux manquants en ${c.title}`)]);
      if (pct !== undefined && pct < 50) why.push(['low', L(`${pct}% in ${c.title}`, `${pct}% في ${c.title}`, `${pct} % en ${c.title}`)]);
      if (s0.seen && s0.seen < weekAgo) why.push(['away', L('has not signed in for a week', 'لم يسجّل الدخول منذ أسبوع', 'pas connecté depuis une semaine')]);
      if (why.length) out.push({ s: s0, c, why });
    }
  }
  if (need && page === 'home') setTimeout(countFollowUps, 0);
  const by = {}; out.forEach(x => { (by[x.s.id] = by[x.s.id] || { s: x.s, items: [] }).items.push(...x.why.map(w => w[1])); });
  return Object.values(by).map(x => ({ ...x, items: [...new Set(x.items)] })).sort((a, b) => b.items.length - a.items.length);
}
function followUpPanel() {
  const list0 = followUps(); if (!list0.length) return '';
  return `<div class="panel"><h2>🔔 ${L('Follow up', 'للمتابعة', 'À suivre')} (${list0.length})</h2><p class="hint">${L('Students who may need a word from you. A message reaches them in Pathways.', 'طلاب قد يحتاجون كلمة منكِ. تصلهم الرسالة في Pathways.', 'Élèves qui ont peut-être besoin d’un mot de votre part.')}</p>
  ${list0.slice(0, 8).map(x => `<div class="mini"><b>${esc(x.s.name)}</b> <span class="hint">${esc(x.s.grade)} ${esc(x.s.class)}</span><div class="hint">${x.items.map(esc).join(' · ')}</div><button class="tablebtn secondary" onclick="followUpMsg('${esc(x.s.id)}')">✉ ${L('Message', 'مراسلة', 'Écrire')}</button></div>`).join('')}${list0.length > 8 ? `<p class="hint">+${list0.length - 8}</p>` : ''}</div>`;
}
function followUpMsg(id) {
  const x = followUps().find(y => y.s.id === id); if (!x) return;
  newMessage();
  const sel = document.getElementById('mTo'); if (sel && [...sel.options].some(o => o.value === id)) sel.value = id;
  const b = document.getElementById('mBody');
  if (b) b.value = L(`Hi ${x.s.name.split(' ')[0]}, I noticed: ${x.items.join('; ')}. Is everything all right? Let me know if you need help catching up.`,
    `مرحباً ${x.s.name.split(' ')[0]}، لاحظتُ: ${x.items.join('؛ ')}. هل كل شيء على ما يرام؟ أخبرني إن احتجت مساعدة لتلحق بالدروس.`,
    `Bonjour ${x.s.name.split(' ')[0]}, j’ai remarqué : ${x.items.join(' ; ')}. Tout va bien ? Dites-moi si vous avez besoin d’aide.`);
}
// Remember the day each person last opened Pathways (one small write a day), so staff can see who has been away.
function markSeen() {
  if (!me || !authUser || me.seen === today()) return;
  me.seen = today();
  F.updateDoc(F.doc(fb.fs, 'users', uid()), { seen: today() }).catch(() => {});
}

/* ---------- help and support ---------- */
const SUPPORT = CFG.support || 'dinabudu@gmail.com';
function helpPage() {
  const role = me.role, uni = uniMode();
  const qa = (q, a) => `<details class="panel" style="margin-bottom:8px"><summary><b>${q}</b></summary><p>${a}</p></details>`;
  const items = [];
  if (role === 'student') items.push(
    qa(L('Where is my work?', 'أين واجباتي؟', 'Où sont mes devoirs ?'), L('Home shows what is due next. Open a course and then Classwork to see every task and quiz.', 'تعرض «الرئيسية» ما هو مطلوب قريباً. افتحي المقرر ثم «الأعمال» لتري كل الواجبات والاختبارات.', 'L’accueil montre la prochaine échéance ; ouvrez un cours puis Travaux.')),
    qa(L('How do I hand in work?', 'كيف أسلّم عملي؟', 'Comment rendre un travail ?'), L('Open the task, write your answer or paste a link to your work, then press Submit. You can update it until your teacher marks it.', 'افتحي الواجب، واكتبي إجابتك أو ضعي رابط عملك، ثم اضغطي «تسليم». يمكنك تعديله حتى يصحّحه المعلم.', 'Ouvrez le devoir, répondez ou collez un lien, puis Rendre.')),
    qa(L('How do I join a live class?', 'كيف أدخل الحصة المباشرة؟', 'Rejoindre un cours en direct ?'), L('When a class is live, a red bar shows on Home. Press Join now. Your teacher sees that you joined.', 'عندما تبدأ الحصة يظهر شريط أحمر في «الرئيسية». اضغطي «ادخل الآن»، وسيرى المعلم أنك انضممت.', 'Une barre rouge apparaît sur l’accueil : appuyez sur Rejoindre.')));
  if (role === 'parent') items.push(
    qa(L('How do I see my child’s work?', 'كيف أتابع عمل طفلي؟', 'Suivre le travail de mon enfant ?'), L('Open My children. Link your child with the code they find under My progress in their own account.', 'افتحي «أبنائي» واربطي طفلك بالكود الموجود في صفحة «تقدّمي» في حسابه.', 'Ouvrez Mes enfants et liez votre enfant avec son code.')),
    qa(L('How do I raise a concern?', 'كيف أرفع ملاحظة أو شكوى؟', 'Signaler une préoccupation ?'), L('Open Concerns, press New, and choose who can see it. The class representative and the school follow it up.', 'افتحي «الملاحظات» واضغطي «جديد» واختاري من يراها. يتابعها ممثل الفصل والمدرسة.', 'Ouvrez Préoccupations, Nouveau, choisissez qui voit.')));
  if (role === 'teacher' || role === 'admin') items.push(
    qa(L('How do I start a course?', 'كيف أبدأ مقرراً؟', 'Créer un cours ?'), L('Open Courses and press New course. Add lessons in the E² flow, then tasks and quizzes under Classwork. Students only see what you publish.', 'افتحي «المقررات» واضغطي «مقرر جديد». أضيفي الدروس بخطوات E²، ثم الواجبات والاختبارات في «الأعمال». يرى الطلاب ما تنشرينه فقط.', 'Ouvrez Cours puis Nouveau cours.')),
    qa(L('How are quizzes marked?', 'كيف تُصحَّح الاختبارات؟', 'Comment les quiz sont corrigés ?'), L('Pathways marks every hand-in from your answer key when you open the class. Matching and ordering give part marks. Open the quiz to see the Question report, hardest question first.', 'يصحّح Pathways كل تسليم من مفتاح الإجابة عند فتحك للفصل. التوصيل والترتيب يعطيان درجات جزئية. افتحي الاختبار لتري «تقرير الأسئلة» بدءاً بالأصعب.', 'Pathways corrige chaque rendu quand vous ouvrez le cours.')));
  if (role === 'admin') items.push(
    qa(L('How do I add many students at once?', 'كيف أضيف طلاباً كثيرين مرة واحدة؟', 'Ajouter beaucoup d’élèves ?'), L('Members, then Import a roster: paste names, emails and classes from a spreadsheet. They are approved automatically when they sign up.', 'الأعضاء ثم «استيراد قائمة»: الصقي الأسماء والبريد والفصول من جدول، وتتم الموافقة عليهم تلقائياً عند التسجيل.', 'Membres, puis Importer une liste.')),
    qa(L('Who owns our data?', 'لمن تعود بياناتنا؟', 'À qui sont nos données ?'), L('Your school does. School settings has the full backup, parent consent, the activity log, and deleting a person or the whole school.', 'لمدرستك. في «إعدادات المدرسة» النسخة الاحتياطية الكاملة وموافقات أولياء الأمور وسجل النشاط وحذف شخص أو المدرسة كلها.', 'À votre école : sauvegarde, consentements, journal et suppression sont dans Réglages.')));
  items.push(qa(L('I forgot my password', 'نسيت كلمة المرور', 'Mot de passe oublié'), L('On the sign-in page press Forgot password. A student with a username asks their teacher or the school admin for help.', 'في صفحة الدخول اضغطي «نسيتِ كلمة المرور؟». الطالب الذي لديه اسم مستخدم يطلب المساعدة من المعلم أو الإدارة.', 'Sur la page de connexion, Mot de passe oublié.')));
  const body = encodeURIComponent(`\n\n---\nPathways LMS · ${roleLabel(role)} · ${uni ? 'university' : 'school'} · ${lang} · ${navigator.userAgent.slice(0, 120)}`);
  return viewTitle(navLabel('help'), L('Answers to common questions, and a way to reach the Pathways team.', 'إجابات الأسئلة الشائعة، وطريقة للتواصل مع فريق Pathways.', 'Réponses fréquentes et contact.'))
    + items.join('') + previewPanel()
    + `<div class="panel"><h2>${L('Still stuck?', 'ما زلتِ بحاجة إلى مساعدة؟', 'Besoin d’aide ?')}</h2><p class="hint">${L('For questions about your class or marks, message your teacher or school in Messages. For a problem with the app, write to the Pathways team.', 'لأسئلة الفصل أو الدرجات راسلي المعلم أو المدرسة من «الرسائل». لمشكلة في التطبيق راسلي فريق Pathways.', 'Pour la classe, écrivez à l’enseignant ; pour l’application, à l’équipe Pathways.')}</p>
    <div class="row"><a class="btnlink" href="mailto:${esc(SUPPORT)}?subject=${encodeURIComponent('Pathways LMS problem')}&body=${body}">🐞 ${L('Report a problem', 'الإبلاغ عن مشكلة', 'Signaler un problème')}</a><a class="btnlink secondary" href="mailto:${esc(SUPPORT)}?subject=${encodeURIComponent('Pathways LMS question')}">✉ ${L('Contact the Pathways team', 'تواصلي مع فريق Pathways', 'Contacter l’équipe')}</a><a class="btnlink secondary" href="privacy.html" target="_blank" rel="noopener">${L('Privacy', 'الخصوصية', 'Confidentialité')}</a></div></div>`;
}

/* ---------- school settings (admin) ---------- */
function schoolSettings() {
  if (!school) return viewTitle(t('schoolSettings'), t('loading'));
  const link = joinUrl(school.code);
  return viewTitle(t('schoolSettings'), esc(school.name))
    + `<div class="panel invite"><h2>${t('inviteTitle')}</h2><p>${t('inviteText')}</p>
    <div class="row"><span class="bigcode">${esc(school.code)}</span><button class="secondary" onclick="copyText('${esc(school.code)}',this)">${t('copy')}</button></div>
    <div class="field" style="margin-top:12px"><label>${t('joinLink')}</label><div class="row"><input readonly value="${esc(link)}" style="flex:1;min-width:0"><button class="secondary" onclick="copyText('${esc(link)}',this)">${t('copy')}</button></div></div>
    <h3 style="margin-top:16px">${L('Class link', 'رابط فصل', 'Lien de classe')}</h3><p class="hint">${L('Send one link per class: students (or parents) who open it find the school, their grade and class already chosen.', 'أرسلي رابطاً لكل فصل: من يفتحه يجد المدرسة والصف والفصل مختارة مسبقاً.', 'Un lien par classe : l’école, le niveau et la classe sont déjà choisis.')}</p>
    <div class="formgrid">${formSelect(t('grade'), 'clG', GR(), GR()[0], null, 'onchange="classLink()"')}${formSelect(t('class'), 'clC', CL(), CL()[0], null, 'onchange="classLink()"')}${formSelect(t('role'), 'clR', uniMode() ? ['student'] : ['student', 'parent'], 'student', roleLabel, 'onchange="classLink()"')}</div>
    <div class="row"><input id="clLink" readonly value="${esc(classJoinUrl(GR()[0], CL()[0], 'student'))}" style="flex:1;min-width:0"><button class="secondary" onclick="copyText(document.getElementById('clLink').value,this)">${t('copy')}</button></div></div>
    <div style="height:15px"></div>
    <div class="panel"><h2>${t('schoolSettings')}</h2>${accreditBadge()}${formSelect(L0('Type', 'النوع', 'Type'), 'ssKind', ['school', 'university'], school.kind === 'university' ? 'university' : 'school', k => k === 'university' ? '🎓 ' + L0('University', 'جامعة', 'Université') : '🏫 ' + L0('School', 'مدرسة', 'École'))}<p class="hint" style="margin-top:-6px">${L0('A university uses years and departments, lecturers, credit hours and transcripts with a GPA, and has no parent accounts.', 'الجامعة تستخدم السنوات والأقسام والمحاضرين والساعات المعتمدة وكشوف الدرجات بالمعدل التراكمي، ولا توجد حسابات لأولياء الأمور.', 'Une université utilise années, départements, enseignants, crédits et relevés avec moyenne (GPA), sans comptes parents.')}</p>${formInput(t('schoolName'), 'ssName', school.name, 'text', 'maxlength="120"')}
    <div class="formgrid">${formSelect(L('Country', 'الدولة', 'Pays'), 'ssCountry', countryOptions(), school.country || '', c => c ? countryName(c) : '—')}${formInput(L('City', 'المدينة', 'Ville'), 'ssCity', school.city || '', 'text', 'maxlength="80"')}</div>
    ${formInput(L('Name in another language (optional)', 'الاسم بلغة أخرى (اختياري)', 'Nom dans une autre langue (facultatif)'), 'ssAlt', school.alt || '', 'text', 'maxlength="120" placeholder="' + esc(L('For example the Arabic or English name, so families find you either way', 'مثلاً الاسم بالعربية أو الإنجليزية، ليجدكم الأهل بأي منهما', 'Par exemple le nom en arabe ou en anglais')) + '"')}
    <div class="formgrid"><div class="field"><label for="ssGrades">${t('gradesLabel')}</label><textarea id="ssGrades" style="min-height:220px">${esc(GR().join('\n'))}</textarea></div>
    <div class="field"><label for="ssClasses">${t('classesLabel')}</label><input id="ssClasses" value="${esc(CL().join(', '))}"><span class="hint">${t('gradesHint')}</span></div></div>
    <button onclick="saveSchool()">${t('save')}</button></div>
    <div style="height:15px"></div>${calendarPanel()}<div style="height:15px"></div>${gradingPanel()}<div style="height:15px"></div>${consentAdminPanel()}<div style="height:15px"></div>${logPanel()}<div style="height:15px"></div>${closePanel()}`;
}
const catLabel0 = k => ({ homework: L('Homework', 'الواجبات', 'Devoirs'), classwork: L('Classwork and activities', 'أعمال الفصل والأنشطة', 'Travail en classe et activités'), quiz: L('Quizzes', 'الاختبارات القصيرة', 'Quiz'), participation: L('Participation', 'المشاركة', 'Participation'), exam: L('Exams', 'الامتحانات', 'Examens') })[k] || k;
function weightInputs(prefix, w) {
  return `<div class="formgrid">${G.CATS.map(k => formInput(catLabel0(k) + ' %', prefix + k, w[k], 'number', `min="0" max="100" step="1" oninput="weightSum('${prefix}')"`)).join('')}</div>
  <p class="hint" id="${prefix}sum">${L('Total', 'المجموع', 'Total')}: ${G.CATS.reduce((x, k) => x + (Number(w[k]) || 0), 0)}%</p>`;
}
function weightSum(prefix) {
  const n = G.CATS.reduce((x, k) => x + (Number(val(prefix + k)) || 0), 0), el = document.getElementById(prefix + 'sum');
  if (el) { el.textContent = `${L('Total', 'المجموع', 'Total')}: ${n}%${n === 100 ? ' ✓' : ' · ' + L('must add up to 100', 'يجب أن يكون المجموع ١٠٠', 'doit faire 100')}`; el.style.color = n === 100 ? '' : 'var(--danger, #b3261e)'; }
}
function readWeights(prefix) { return G.cleanWeights(Object.fromEntries(G.CATS.map(k => [k, Number(val(prefix + k))]))); }
function gradingPanel() {
  const g = G.schoolGrading(school);
  return `<div class="panel"><h2>${L('Grading', 'احتساب الدرجات', 'Notation')}</h2>
    <p class="hint">${L('These rules apply to every course: work that is handed in but not marked yet does not count; work never handed in counts as zero only after its due date, unless the teacher excuses it; drafts never count. Support and extension versions are marked out of the same total on the same main rubric.', 'تُطبَّق هذه القواعد على كل المقررات: العمل المُسلَّم الذي لم يُصحَّح لا يُحتسب، والعمل غير المُسلَّم يُحتسب صفراً بعد موعد تسليمه فقط ما لم يعذره المعلم، والمسودات لا تُحتسب. نسختا الدعم والإثراء تُقيَّمان من الدرجة نفسها وبسلّم التقدير الأساسي نفسه.', 'Ces règles valent pour tous les cours : un travail rendu mais non corrigé ne compte pas ; un travail jamais rendu compte zéro seulement après la date limite, sauf s’il est excusé ; les brouillons ne comptent pas. Les versions soutien et approfondissement sont notées sur le même total et la même grille.')}</p>
    ${formSelect(L('How the course percentage is worked out', 'طريقة احتساب نسبة المقرر', 'Calcul du pourcentage du cours'), 'grMode', ['points', 'weights'], g.mode, v => v === 'weights' ? L('A percentage for each type of work', 'نسبة لكل نوع من الأعمال', 'Un pourcentage par type de travail') : L('Every mark counts by its points', 'كل درجة تُحتسب بنقاطها', 'Chaque note compte selon ses points'), 'onchange="document.getElementById(\'grW\').style.display=this.value===\'weights\'?\'\':\'none\'"')}
    <div id="grW" style="${g.mode === 'weights' ? '' : 'display:none'}">${weightInputs('grw_', g.w)}
    <p class="hint">${L('A type of work with nothing counted yet is skipped, and the others are scaled up to 100%.', 'إذا لم يُحتسب شيء بعد في نوع من الأعمال يُتجاوز، وتُكبَّر الأنواع الأخرى لتصل إلى ١٠٠٪.', 'Un type sans aucune note est ignoré et les autres sont ramenés à 100 %.')}</p>
    <label class="opt"><input type="checkbox" id="grTeach" ${g.teacherEdit ? 'checked' : ''}> ${L('Teachers can change the percentages for their own course', 'يمكن للمعلمين تغيير النسب في مقرراتهم', 'Les enseignants peuvent changer les pourcentages de leur cours')}</label></div>
    ${formInput(L('Exceptions: most extra marks a teacher can give on one piece of work (% of its marks, 0 to 25)', 'الاستثناءات: أقصى درجات إضافية يمنحها المعلم في عمل واحد (٪ من درجته، من ٠ إلى ٢٥)', 'Exceptions : maximum de points en plus sur un travail (% de ses points, 0 à 25)'), 'grCap', g.extraCap, 'number', 'min="0" max="25" step="1"')}
    <p class="hint">${L('A teacher ticks Exception on one student’s work and writes the reason. Only staff see the reason; the gradebook and report show a ✱ beside the mark, and a course percentage never goes above 100.', 'يضع المعلم علامة «استثناء» على عمل طالب ويكتب السبب. السبب يراه الطاقم فقط، ويظهر ✱ بجانب الدرجة في سجل الدرجات والتقرير، ولا تتجاوز نسبة المقرر ١٠٠٪.', 'L’enseignant coche Exception sur le travail d’un élève et écrit la raison, visible du personnel seulement ; un ✱ apparaît à côté de la note et le pourcentage du cours ne dépasse jamais 100.')}</p>
    <button onclick="saveGrading()">${t('save')}</button></div>`;
}
async function saveGrading() {
  const mode = val('grMode') === 'weights' ? 'weights' : 'points';
  const w = readWeights('grw_');
  if (mode === 'weights' && !w) return notify(L('The percentages must be whole numbers that add up to 100.', 'يجب أن تكون النسب أعداداً صحيحة مجموعها ١٠٠.', 'Les pourcentages doivent être des nombres entiers dont la somme fait 100.'));
  const cap = Math.max(0, Math.min(G.MAX_EXTRA_CAP, Math.round(Number(val('grCap')) || 0)));
  const grading = { mode, w: w || G.schoolGrading(school).w, teacherEdit: !!(document.getElementById('grTeach') || {}).checked, extraCap: cap };
  if (await guard(() => F.updateDoc(F.doc(fb.fs, 'schools', sid()), { grading }))) { notify(t('saved')); logAct('grading rules', grading.mode === 'weights' ? Object.entries(grading.w || {}).map(([k, v]) => k + ' ' + v + '%').join(', ') : 'points'); }
}
function classJoinUrl(g, c, r) { return joinUrl(school.code) + '&g=' + encodeURIComponent(g) + '&c=' + encodeURIComponent(c) + '&r=' + r; }
function classLink() { const el = document.getElementById('clLink'); if (el) el.value = classJoinUrl(val('clG'), val('clC'), val('clR')); }
function accreditBadge() {
  if (mySchoolDir === undefined) { mySchoolDir = null; F.getDoc(F.doc(fb.fs, 'directory', sid())).then(d => { mySchoolDir = d.exists() ? d.data() : false; softRender(); }).catch(() => { mySchoolDir = false; }); }
  if (mySchoolDir === null) return '';
  const open = (school.status || 'active') === 'active', on = open ? !!mySchoolDir : school.listed !== false;
  const state = mySchoolDir
    ? `<div class="schoolfound">✓ ${uniMode() ? L('Students and lecturers can find your university by name when they sign up.', 'يمكن للطلاب والمحاضرين إيجاد جامعتك بالاسم عند التسجيل.', 'On trouve votre université par son nom à l’inscription.') : L('Parents, students and teachers can find your school by name when they sign up.', 'يمكن للأهل والطلاب والمعلمين إيجاد مدرستك بالاسم عند التسجيل.', 'Parents, élèves et enseignants trouvent votre école par son nom à l’inscription.')}${mySchoolDir.accredited ? ' ' + L('Roots-accredited.', 'معتمدة من Roots.', 'Accréditée Roots.') : ''}</div>`
    : !open ? `<p class="hint">${L('Your school shows in the sign-up search once the Pathways team opens it.', 'تظهر مدرستك في بحث التسجيل بعد أن يفتحها فريق Pathways.', 'Votre école apparaîtra dans la recherche après son ouverture.')}</p>`
    : `<p class="hint">${L('Hidden from the sign-up search. People join with your code or link.', 'مخفية من بحث التسجيل. ينضم الأعضاء بالكود أو الرابط.', 'Masquée de la recherche. On rejoint avec le code ou le lien.')}</p>`;
  return state + `<label style="display:flex;align-items:center;gap:10px;margin:4px 0 14px;font-weight:600"><input type="checkbox" id="ssListed" style="width:22px;height:22px;flex:none;margin:0" ${on ? 'checked' : ''} ${open ? '' : 'disabled'}> ${L('Show us in the sign-up search', 'أظهري مدرستنا في بحث التسجيل', 'Afficher l’école dans la recherche')}</label>`;
}
async function saveSchool() {
  const name = val('ssName').trim().slice(0, 120);
  const country = val('ssCountry'), city = val('ssCity').trim().slice(0, 80);
  const grades = [...new Set(val('ssGrades').split('\n').map(s => s.trim().replace(/\//g, '-').slice(0, 30)).filter(Boolean))].slice(0, 30);
  const classes = [...new Set(val('ssClasses').split(',').map(s => s.trim().replace(/\//g, '-').slice(0, 15)).filter(Boolean))].slice(0, 20);
  if (!name || !grades.length || !classes.length) return notify(t('nameReq'));
  const alt = val('ssAlt').trim().slice(0, 120), lb = document.getElementById('ssListed');
  const open = (school.status || 'active') === 'active', listed = lb && !lb.disabled ? lb.checked : school.listed !== false;
  const ok = await guard(async () => {
    const kind = val('ssKind') === 'university' ? 'university' : 'school';
    await F.updateDoc(F.doc(fb.fs, 'schools', sid()), { name, grades, classes, country, city, kind, alt, listed });
    await F.updateDoc(F.doc(fb.fs, 'schoolCodes', school.code), { name, grades, classes, kind });
    // The sign-up search entry follows the school's choice: shown (and kept up to date) or hidden.
    if (open && listed && mySchoolDir) await F.updateDoc(F.doc(fb.fs, 'directory', sid()), { name, alt, grades, classes, country, city, kind });
    else if (open && listed) await F.setDoc(F.doc(fb.fs, 'directory', sid()), dirEntry({ ...school, id: sid(), name, alt, grades, classes, country, city, kind }, false));
    else if (!listed && mySchoolDir) await F.deleteDoc(F.doc(fb.fs, 'directory', sid()));
  });
  mySchoolDir = undefined;
  if (ok) { notify(t('saved')); logAct('school settings', `${name} · ${grades.length} grades · ${classes.length} classes`); }
}

/* ---------- Roots owner: all schools ---------- */
async function loadOwnerUsage() {
  const day = quotaDay(); if (ownerUsageDay === day) return; ownerUsageDay = day; ownerUsage = {};
  await Promise.all(allSchools.filter(x => x.status === 'active').map(async x => { try { const d = await F.getDoc(F.doc(fb.fs, 'schools', x.id, 'usage', day)); ownerUsage[x.id] = d.exists() ? Number(d.data().reads) || 0 : 0; } catch (e) {} }));
  softRender();
}
function schoolsPage() {
  if (isOwner) loadOwnerUsage();
  const rows = allSchools.slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
  const date = v => v && v.toDate ? v.toDate().toISOString().slice(0, 10) : (typeof v === 'string' ? v.slice(0, 10) : '');
  const waiting = rows.filter(s => s.status === 'pending');
  return previewPanel() + viewTitle(t('schools'), `${t('schoolsHint')} · ${rows.length}`) + requestsPanel()
    + `<div class="panel ${waiting.length ? 'waitpanel' : ''}"><h2>⏳ ${L('New schools waiting for your approval', 'مدارس جديدة بانتظار موافقتك', 'Nouvelles écoles à valider')} · ${waiting.length}</h2>${waiting.map(s => `<div class="item"><div class="row space"><div><b>${esc(s.name)}</b> <span class="hint">· ${s.country ? esc(countryName(s.country)) : '—'}${s.city ? ' · ' + esc(s.city) : ''} · ${esc(date(s.createdAt))}</span>${s.contact ? `<div>${esc(s.contact)}</div>` : ''}${s.adminEmail ? `<div class="hint">${esc(s.adminEmail)}</div>` : ''}</div><div class="row"><button onclick="reviewSchool('${esc(s.id)}','active')">✓ ${L('Approve and open', 'وافقي وافتحي الحساب', 'Valider')}</button><button class="secondary" onclick="reviewSchool('${esc(s.id)}','declined')">${L('Decline', 'رفض', 'Refuser')}</button></div></div></div>`).join('') || `<p class="hint">${L('No schools are waiting. New schools appear here as soon as they register.', 'لا توجد مدارس بانتظار الموافقة. تظهر المدارس الجديدة هنا فور تسجيلها.', 'Aucune école en attente.')}</p>`}</div>`
    + `<div class="panel scroll"><table><thead><tr><th>${t('schoolName')}</th><th>${L('Country', 'الدولة', 'Pays')}</th><th>${L('City', 'المدينة', 'Ville')}</th><th>${t('schoolCode')}</th><th>${t('created')}</th><th>${L('Status · public list', 'الحالة · القائمة العامة', 'Statut · liste publique')}</th></tr></thead><tbody>${rows.map(s => `<tr><td>${esc(s.name)}${ownerUsage && ownerUsage[s.id] ? `<div class="hint">${L('Today', 'اليوم', 'Aujourd’hui')}: ~${ownerUsage[s.id].toLocaleString()} ${L('reads', 'قراءة', 'lectures')}</div>` : ''}</td><td>${s.country ? esc(countryName(s.country)) : '—'}</td><td>${esc(s.city || '—')}</td><td><b class="code">${esc(s.code)}</b></td><td>${esc(date(s.createdAt))}</td>
      <td>${s.status === 'pending' ? '⏳ ' + L('Waiting', 'بانتظار الموافقة', 'En attente') : s.status === 'declined' ? `<button class="tablebtn secondary" onclick="reviewSchool('${esc(s.id)}','active')">${L('Declined · open it', 'مرفوضة · افتحيها', 'Refusée · ouvrir')}</button>` : `<button class="tablebtn ${allDirectory[s.id] ? '' : 'secondary'}" onclick="toggleListed('${esc(s.id)}')">${allDirectory[s.id] ? '✓ ' + L('In the sign-up search', 'في بحث التسجيل', 'Dans la recherche') : L('Hidden · show it', 'مخفية · أظهريها', 'Masquée · afficher')}</button> ${allDirectory[s.id] ? `<button class="tablebtn ${allDirectory[s.id].accredited ? '' : 'secondary'}" onclick="toggleAccredit('${esc(s.id)}')">${allDirectory[s.id].accredited ? '✓ ' + L('Accredited', 'معتمدة', 'Accréditée') : L('Accredit', 'اعتماد', 'Accréditer')}</button>` : ''}`}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">—</td></tr>`}</tbody></table>
      <p class="hint">${L('Every open school can be found by name when people sign up, unless you or its admin hide it. A school with no country shows up when its name is searched from any country. “Accredited” adds the Roots-accredited label.', 'كل مدرسة مفتوحة يمكن إيجادها بالاسم عند التسجيل، إلا إذا أخفيتِها أنتِ أو إدارتها. المدرسة بلا دولة تظهر عند البحث باسمها من أي دولة. «اعتماد» يضيف شارة معتمدة من Roots.', 'Chaque école ouverte est trouvable par son nom à l’inscription, sauf si elle est masquée. « Accréditer » ajoute le label Roots.')}</p></div>`;
}
function reviewSchool(id, status) {
  const s = allSchools.find(x => x.id === id); if (!s) return;
  const go = () => guard(async () => {
    await F.updateDoc(F.doc(fb.fs, 'schools', id), { status, reviewedAt: F.serverTimestamp() });
    // An open school can be found by name when people sign up (unless it chose to stay hidden); a declined one cannot.
    if (status === 'active' && s.listed !== false) await F.setDoc(F.doc(fb.fs, 'directory', id), dirEntry(s, allDirectory[id] && allDirectory[id].accredited));
    if (status !== 'active' && allDirectory[id]) await F.deleteDoc(F.doc(fb.fs, 'directory', id));
  });
  if (status === 'active') return ask(L(`Open ${s.name}'s account? Its admin can then add teachers and students, and people can join with its code.`, `فتح حساب ${s.name}؟ ستتمكن إدارتها من إضافة المعلمين والطلاب، ويمكن الانضمام بكودها.`, `Ouvrir le compte de ${s.name} ?`), go);
  ask(L(`Decline ${s.name}? Its admin will see that the account was not opened. You can open it later from this page.`, `رفض ${s.name}؟ سترى إدارتها أن الحساب لم يُفتح، ويمكنك فتحه لاحقاً من هذه الصفحة.`, `Refuser ${s.name} ?`), go);
}
// What the public sign-up search shows about a school: no people, no contact details.
function dirEntry(s, accredited) {
  return { schoolId: s.id, kind: s.kind === 'university' ? 'university' : 'school', name: String(s.name || '').slice(0, 120), alt: String(s.alt || '').slice(0, 120), country: s.country || '', city: s.city || '', grades: s.grades || DEFAULT_GRADES, classes: s.classes || DEFAULT_CLASSES, accredited: !!accredited, listedAt: F.serverTimestamp() };
}
// Every open school is findable when people sign up. Runs once a session in the owner's browser and lists any open school
// that is missing (schools opened before listing was automatic), except schools that chose to stay hidden.
function autoList() {
  if (autoListed || !isOwner || !allSchools.length) return;
  autoListed = true;
  allSchools.filter(s => (s.status || 'active') === 'active' && s.listed !== false && !allDirectory[s.id])
    .forEach(s => F.setDoc(F.doc(fb.fs, 'directory', s.id), dirEntry(s, false)).catch(e => console.warn('list school', s.id, e)));
}
function toggleListed(id) {
  const s = allSchools.find(x => x.id === id); if (!s) return;
  if (allDirectory[id]) return ask(L(`Hide ${s.name} from the sign-up search? People can still join with its code or link.`, `إخفاء ${s.name} من بحث التسجيل؟ يمكن الانضمام بكودها أو رابطها.`, `Masquer ${s.name} de la recherche ? On peut toujours rejoindre avec le code.`),
    () => guard(async () => { await F.updateDoc(F.doc(fb.fs, 'schools', id), { listed: false }); await F.deleteDoc(F.doc(fb.fs, 'directory', id)); }));
  guard(async () => { await F.updateDoc(F.doc(fb.fs, 'schools', id), { listed: true }); await F.setDoc(F.doc(fb.fs, 'directory', id), dirEntry(s, false)); });
}
function toggleAccredit(id) {
  const s = allSchools.find(x => x.id === id), d = allDirectory[id]; if (!s) return;
  if (d && d.accredited) return ask(L(`Remove Roots accreditation from ${s.name}? It stays in the sign-up search.`, `إلغاء اعتماد ${s.name}؟ تبقى في بحث التسجيل.`, `Retirer l'accréditation de ${s.name} ?`), () => guard(() => F.updateDoc(F.doc(fb.fs, 'directory', id), { accredited: false })));
  ask(L(`Accredit ${s.name}? It shows “Roots-accredited” in the sign-up search.`, `اعتماد ${s.name}؟ ستظهر «معتمدة من Roots» في بحث التسجيل.`, `Accréditer ${s.name} ?`),
    () => guard(() => d ? F.updateDoc(F.doc(fb.fs, 'directory', id), { accredited: true, accreditedAt: F.serverTimestamp() }) : F.setDoc(F.doc(fb.fs, 'directory', id), { ...dirEntry(s, true), accreditedAt: F.serverTimestamp() })));
}
function doneRequest(id) { guard(() => F.deleteDoc(F.doc(fb.fs, 'schoolRequests', id))); }
function requestsPanel() {
  const date = v => v && v.toDate ? v.toDate().toISOString().slice(0, 10) : '';
  const rows = allRequests.slice().sort((a, b) => String(SS.tokens(a.school).join('')).localeCompare(String(SS.tokens(b.school).join(''))) || ((b.createdAt && b.createdAt.seconds) || 0) - ((a.createdAt && a.createdAt.seconds) || 0));
  const same = {}; rows.forEach(r => { const k = SS.tokens(r.school).join(''); same[k] = (same[k] || 0) + 1; });
  return `<div class="panel ${rows.length ? 'waitpanel' : ''}"><h2>👪 ${L('Schools people asked for', 'مدارس طلبها المستخدمون', 'Écoles demandées')} · ${rows.length}</h2>
    <p class="hint">${L('These people made an account but their school isn’t on Pathways yet. When the school registers and you open it, they find it in the search and the school approves them. Tap Done once you’ve followed up.', 'أنشأ هؤلاء حساباً لكن مدرستهم ليست على Pathways بعد. عندما تسجّل المدرسة وتفتحينها، يجدونها في البحث وتوافق المدرسة عليهم. اضغطي «تم» بعد المتابعة.', 'Ces personnes ont un compte mais leur école n’est pas sur Pathways. Quand l’école est ouverte, elles la trouvent et l’école les approuve.')}</p>
    ${rows.length ? `<div class="scroll"><table><thead><tr><th>${t('schoolName')}</th><th>${L('City', 'المدينة', 'Ville')}</th><th>${L('Asked by', 'الطلب من', 'Demandé par')}</th><th>${t('created')}</th><th></th></tr></thead><tbody>${rows.map(r => { const n = same[SS.tokens(r.school).join('')]; return `<tr><td><b>${esc(r.school)}</b>${n > 1 ? ` <span class="stag">${n} ${L('people', 'أشخاص', 'personnes')}</span>` : ''}</td><td>${esc([r.city, r.country ? countryName(r.country) : ''].filter(Boolean).join(' · ') || '—')}</td><td>${esc(r.person || '')} · ${esc(roleLabel(r.role))}<div class="hint">${esc(r.email || '')}</div></td><td>${esc(date(r.createdAt))}</td><td><button class="tablebtn secondary" onclick="doneRequest('${esc(r.id)}')">${L('Done', 'تم', 'Fait')}</button></td></tr>`; }).join('')}</tbody></table></div>` : ''}</div><div style="height:15px"></div>`;
}

/* ---------- reports ---------- */
function reports() {
  const items = viewIssues(), complete = items.filter(x => x.status === 'closed').length;
  return viewTitle(t('reports'), t('reportsHint'), `<button class="secondary no-print" onclick="window.print()">${t('print')}</button>`)
    + `<div class="cards"><div class="card"><div class="metric">${items.length}</div>${t('total')}</div><div class="card"><div class="metric">${activeCount(items)}</div>${t('open')}</div><div class="card"><div class="metric">${complete}</div>${t('resolved')}</div><div class="card"><div class="metric">${items.length ? Math.round(complete / items.length * 100) : 0}%</div>${L('Resolution rate', 'نسبة الحل', 'Taux de résolution')}</div></div>
  <div class="panel"><h2>${L('Issue register', 'سجل الملاحظات', 'Registre des points')}</h2>${issueTable(items)}
  <div class="row no-print" style="margin-top:18px"><button onclick="exportIssues()">${t('export')}</button>${isAdmin() ? `<button class="secondary" onclick="exportAll()">${t('exportAll')}</button>` : ''}</div>
  <p class="hint">${L('Export only with permission, and avoid exposing private concerns.', 'صدّري البيانات بعد التأكد من الصلاحيات وعدم كشف الملاحظات الخاصة.', 'N’exportez qu’avec autorisation et sans divulguer les données privées.')}</p></div>`;
}
function csv(v) { return '"' + String(v ?? '').replace(/"/g, '""') + '"'; }
function download(name, content, type) { const blob = new Blob(['﻿', content], { type }), url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function exportIssues() {
  const cols = ['id', 'title', 'description', 'category', 'grade', 'class', 'priority', 'status', 'visibility', 'owner', 'due', 'schoolResponse', 'created'];
  download('roots-parent-voice-concerns-' + today() + '.csv', [cols.join(','), ...viewIssues().map(i => cols.map(k => csv(i[k])).join(','))].join('\r\n'), 'text/csv');
}
function plain(o) { return JSON.parse(JSON.stringify(o, (k, v) => v && typeof v === 'object' && typeof v.toDate === 'function' ? v.toDate().toISOString() : v)); }
function exportAll() { download('roots-parent-voice-backup-' + today() + '.json', JSON.stringify(plain({ exported: new Date().toISOString(), school, issues: allIssues(), meetings: S.meetings, checks: S.checks, users: S.users }), null, 2), 'application/json'); }

/* ---------- account ---------- */
function account() {
  return viewTitle(t('account'), esc(shownEmail(authUser.email)))
    + `<div class="two"><div class="panel"><h2>${t('fullName')}</h2>${formInput(t('fullName'), 'acName', me.name, 'text', 'maxlength="100"')}<button onclick="saveName()">${t('changeName')}</button>
    <p class="hint">${esc(school ? school.name : '')} · ${t('role')}: ${esc(roleLabel(me.role))}${me.grade ? ' · ' + esc(me.grade) + ' · ' + esc(me.class) : ''}</p></div>
    <div class="panel"><h2>${t('password')}</h2>${isUserAcct(authUser.email) ? `${formInput(L('New password', 'كلمة مرور جديدة', 'Nouveau mot de passe'), 'acPass', '', 'password', 'autocomplete="new-password" minlength="6"')}<button class="secondary" onclick="changePass()">${L('Change password', 'تغيير كلمة المرور', 'Changer le mot de passe')}</button>` : `<button class="secondary" onclick="accountReset()">${t('sendReset')}</button>`}<div style="height:14px"></div><button class="warn" onclick="doSignOut()">${t('signOut')}</button></div></div>
    ${themePicker()}${addrPicker(true)}${digestPanel()}
    <p class="hint">${L('Keep medical details and safeguarding cases out of messages and comments here, and use your official channels for those.', 'لا تكتبي بيانات طبية أو حالات حماية الطفل في الرسائل والتعليقات هنا، واستخدمي القنوات الرسمية لذلك.', 'Ne notez ni données médicales ni cas de protection de l’enfance dans les messages et commentaires ; utilisez les canaux officiels.')}</p>`;
}
async function saveName() { const n = val('acName').trim(); if (!n) return notify(t('nameReq')); if (await guard(() => F.updateDoc(F.doc(fb.fs, 'users', uid()), { name: n.slice(0, 100) }))) notify(t('saved')); }
async function changePass() {
  const p = val('acPass'); if (p.length < 6) return notify(L('Password must be at least 6 characters.', 'كلمة المرور 6 أحرف على الأقل.', 'Au moins 6 caractères.'));
  try { await F.updatePassword(authUser, p); notify(t('saved')); }
  catch (e) { notify(String(e && e.code).includes('requires-recent-login') ? L('For safety, sign out, sign in again, then change your password.', 'للأمان، سجّل الخروج ثم الدخول مرة أخرى، ثم غيّر كلمة المرور.', 'Reconnectez-vous puis réessayez.') : authError(e)); }
}
async function accountReset() { try { await F.sendPasswordResetEmail(fb.auth, authUser.email); notify(t('resetSent')); } catch (e) { notify(authError(e)); } }

/* =====================================================================
   Pathways LMS — courses, lessons, assignments & quizzes, gradebook,
   attendance, announcements, student progress, parent view
   ===================================================================== */
function navLabel(p) {
  const n = {
    home: L('Home', 'الرئيسية', 'Accueil'), calendar: L('Calendar', 'التقويم', 'Calendrier'), inbox: L('Messages', 'الرسائل', 'Messages') + (unreadCount() ? ` (${unreadCount()})` : ''),
    courses: L('Courses', 'المقررات', 'Cours'), gradebook: L('Gradebook', 'سجل الدرجات', 'Carnet de notes'),
    attendance: L('Attendance', 'الحضور', 'Présences'), news: L('Announcements', 'الإعلانات', 'Annonces'),
    progress: L('My progress', 'تقدّمي', 'Mes progrès'), children: L('My children', 'أبنائي', 'Mes enfants'), timetable: ttLabel() + (liveNow().length ? ' 🔴' : ''), recordings: L('Recordings', 'التسجيلات', 'Enregistrements'), offices: L('School building', 'مبنى المدرسة', 'Bâtiment'), classes: clsLabel(), hours: hoursMgr() ? L('Staff hours', 'ساعات العاملين', 'Heures du personnel') : L('My hours', 'ساعاتي', 'Mes heures'), help: L('Help', 'المساعدة', 'Aide')
  };
  return n[p] || t(p);
}
function setSignupRole(r) { signupRole = r; flash = ''; render(); }
function setInst(k) { signupInst = k === 'university' ? 'university' : 'school'; render(); }
function stopView() { stopHours(); viewUnsubs.forEach(u => { try { u(); } catch (e) {} }); viewUnsubs = []; S_lessons = []; S_att = []; S_key = null; S_rec = []; recKey = ''; S_rooms = []; S_pres = []; roomKey = ''; S_posts = []; postsKey = ''; }

const viewSub = (q, fn) => viewUnsubs.push(snap(q, s => { fn(s); softRender(); }, onErr));
async function ensureStudentCode(schoolId, name, g, c) {
  let code = newCode();
  for (let i = 0; i < 5; i++) { let taken = false; try { taken = (await F.getDoc(F.doc(fb.fs, 'schools', schoolId, 'studentCodes', code))).exists(); } catch (e) {} if (!taken) break; code = newCode(); }
  await F.setDoc(F.doc(fb.fs, 'schools', schoolId, 'studentCodes', code), { uid: authUser.uid, name: name.slice(0, 100), grade: g, class: c });
  await F.updateDoc(F.doc(fb.fs, 'users', authUser.uid), { studentCode: code });
}
const fmtDate = d => { if (!d) return '—'; const x = new Date(String(d).slice(0, 10) + 'T12:00:00'); return isNaN(x) ? String(d).slice(0, 10) : x.toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang, { weekday: 'short', day: 'numeric', month: 'short' }); };
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const courseName = id => (S.courses.find(c => c.id === id) || Object.values(S.kidCourses).flat().find(c => c.id === id) || {}).title || '—';
const myCourses = () => (isTeacher() ? S.courses.filter(c => teachesCourse(c)) : S.courses);
const rosterFor = (g, c) => S.students.filter(u => u.grade === g && u.class === c && u.approved).sort((a, b) => String(a.name).localeCompare(String(b.name)));
const subFor = (aid, sidu) => S.subs.find(x => x.assignmentId === aid && x.studentId === sidu);
const isLate = (a, sub) => a.due && (sub ? String(sub.submittedOn || '') > a.due : today() > a.due);

/* ---------- courses list ---------- */
function coursesPage() {
  const list = filtered(myCourses()).sort((a, b) => String(a.title).localeCompare(String(b.title)));
  const others = isTeacher() ? filtered(S.courses.filter(c => !teachesCourse(c))) : [];
  const card = c => `<div class="panel coursecard" onclick="openCourseView('${esc(c.id)}')"><div class="row space"><h3>${esc(c.title)}</h3>${c.published ? '' : `<span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>`}</div>
    <div class="hint">${esc(c.grade)} · ${esc(c.class)}${c.teacherName ? ' · ' + esc(c.teacherName) : ''}${uniMode() && credits(c) ? ` · ${credits(c)} ${L('credits', 'ساعات', 'crédits')}` : ''}${uniMode() && c.semester ? ' · ' + esc(c.semester) : ''}</div><p class="muted">${esc(String(c.description || '').slice(0, 140))}</p>
    ${isTeacher() && !teachesCourse(c) ? '' : `<div class="hint">${S.assignments.filter(a => a.courseId === c.id).length} ${L('assignments', 'تكليفات', 'devoirs')}</div>`}</div>`;
  return viewTitle(navLabel('courses'), esc(school ? school.name : ''), canTeach() ? `<button onclick="editCourse('new')">+ ${L('New course', 'مقرر جديد', 'Nouveau cours')}</button>` : '')
    + e2ImportBanner()
    + `<div class="three">${list.map(card).join('') || `<div class="panel empty">${L('No courses yet', 'لا توجد مقررات بعد', 'Aucun cours pour le moment')}</div>`}</div>`
    + (others.length ? `<h2 style="margin-top:22px">${L('Other courses in the school', 'مقررات أخرى في المدرسة', "Autres cours de l'école")}</h2><div class="three">${others.map(card).join('')}</div>` : '');
}
function e2ImportBanner() {
  if (!e2Import || !canTeach()) return '';
  const mine = myCourses().slice().sort((a, b) => String(a.title).localeCompare(String(b.title)));
  return `<div class="notice" style="margin-bottom:14px"><b>E² · ${L('Lesson plan ready to add', 'خطة درس جاهزة للإضافة', 'Plan de leçon prêt')}:</b> ${esc(e2Import.title || '—')}
  ${mine.length ? `<div class="row" style="margin-top:8px">${drawSelect('e2Course', mine.map(c => c.id), mine[0].id, id => { const c = mine.find(x => x.id === id); return c.title + ' · ' + c.grade + ' ' + c.class; })}<button onclick="useE2Import()">${L('Add to this course', 'أضيفيها إلى هذا المقرر', 'Ajouter à ce cours')}</button><button class="secondary" onclick="dropE2Import()">${t('cancel')}</button></div>`
    : `<p class="hint">${L('Create a course first, then come back here to add the lesson.', 'أنشئي مقرراً أولاً ثم عودي لإضافة الدرس.', 'Créez d’abord un cours.')}</p>`}</div>`;
}
function dropE2Import() { e2Import = null; try { sessionStorage.removeItem('roots-e2-import'); } catch (e) {} render(); }
function useE2Import() {
  const id = val('e2Course'); if (!id || !e2Import) return;
  const imp = e2Import; dropE2Import(); openCourseView(id);
  const yt = /youtu\.?be/i.test(imp.resourceUrl);
  editLesson('new', { title: imp.title, objective: imp.objective, video: yt ? imp.resourceUrl : '', links: !yt && safeUrl(imp.resourceUrl) ? L('Resource', 'مصدر', 'Ressource') + ' | ' + imp.resourceUrl : '', body: imp.content, e2: Object.fromEntries(['hook', 'teach', 'practice', 'connect', 'reflect'].map(k => [k, String(imp.blueprint[k] || '').slice(0, 4000)])), published: false });
}
function editCourse(id) {
  const c = id === 'new' ? {} : (S.courses.find(x => x.id === id) || {});
  modal(`<h2>${id === 'new' ? L('New course', 'مقرر جديد', 'Nouveau cours') : L('Edit course', 'تعديل المقرر', 'Modifier le cours')}</h2>
  ${formInput(L('Course title', 'عنوان المقرر', 'Titre du cours'), 'cTitle', c.title, 'text', 'maxlength="120"')}
  ${formArea(t('description'), 'cDesc', c.description)}
  <div class="field"><label for="cSkills">${L('Skills this course builds — one per line', 'المهارات التي يبنيها المقرر — مهارة في كل سطر', 'Compétences du cours — une par ligne')}</label><textarea id="cSkills" placeholder="${L('Reading fluency\nTajweed rules\nVocabulary', 'الطلاقة في القراءة\nأحكام التجويد\nالمفردات', 'Lecture fluide\nRègles de tajwid\nVocabulaire')}">${esc(courseSkills(c).join('\n'))}</textarea><span class="hint">${L('Tag quizzes and rubric rows with these skills to see each student’s progress per skill.', 'اربطي الاختبارات وبنود سلّم التقدير بهذه المهارات لتري تقدّم كل طالب في كل مهارة.', 'Liez quiz et grilles à ces compétences pour suivre chaque élève.')}</span></div>
  <div class="formgrid">${formSelect(t('grade'), 'cGrade', GR(), c.grade || (grade === 'All' ? GR()[0] : grade))}${formSelect(t('class'), 'cClass', CL(), c.class || (cls === 'All' ? CL()[0] : cls))}</div>
  <div class="field"><span class="flabel" id="cColorLbl">${L('Colour', 'اللون', 'Couleur')}</span><div class="swatches" role="radiogroup" aria-labelledby="cColorLbl">${COURSE_PALETTE.map((col, i) => `<label title="${esc(colourName(col))}"><input type="radio" name="cColor" value="${col}" aria-label="${esc(colourName(col))}" ${courseColor(c.id ? c : { id: 'x' }) === col && (c.color || c.id) ? 'checked' : ''}><span style="background:${col}"></span></label>`).join('')}</div></div>
  ${uniMode() ? `<div class="formgrid">${formSelect(L('Credit hours', 'الساعات المعتمدة', 'Crédits'), 'cCredits', ['0', '1', '2', '3', '4', '5', '6'], String(credits(c) || 3))}${formInput(L('Semester', 'الفصل الدراسي', 'Semestre'), 'cSem', c.semester || uniTermName(), 'text', 'maxlength="40" placeholder="Fall 2026"')}</div>` : ''}
  ${courseWeightFields(c)}
  ${formSelect(L('Visible to students?', 'ظاهر للطلاب؟', 'Visible aux élèves ?'), 'cPub', ['yes', 'no'], c.published === false ? 'no' : 'yes', v => v === 'yes' ? L('Published', 'منشور', 'Publié') : L('Draft', 'مسودة', 'Brouillon'))}
  <div class="row"><button onclick="saveCourse('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>${id !== 'new' ? copyCourseFields(c) : ''}`);
}
const weightLine = w => G.CATS.filter(k => w[k]).map(k => `${catLabel0(k)} ${w[k]}%`).join(' · ');
function courseWeightFields(c) {
  const g = G.schoolGrading(school);
  if (g.mode !== 'weights') return '';
  if (!g.teacherEdit) return `<p class="hint">${L('Grading set by the school', 'احتساب الدرجات تحدده المدرسة', 'Notation fixée par l’école')}: ${esc(weightLine(g.w))}</p>`;
  const own = G.cleanWeights(c.weights);
  return `<div class="field"><label class="opt"><input type="checkbox" id="cOwnW" ${own ? 'checked' : ''} onchange="document.getElementById('cW').style.display=this.checked?'':'none'"> ${L('Use different percentages for this course', 'استخدام نسب مختلفة لهذا المقرر', 'Pourcentages propres à ce cours')}</label>
  <span class="hint">${L('School percentages', 'نسب المدرسة', 'Pourcentages de l’école')}: ${esc(weightLine(g.w))}</span></div>
  <div id="cW" style="${own ? '' : 'display:none'}">${weightInputs('cw_', own || g.w)}</div>`;
}
async function saveCourse(id) {
  const title = val('cTitle').trim(); if (!title) return notify(t('titleReq'));
  const gs = G.schoolGrading(school), ownBox = document.getElementById('cOwnW');
  let weights;
  if (gs.mode === 'weights' && gs.teacherEdit && ownBox) {
    if (ownBox.checked) { weights = readWeights('cw_'); if (!weights) return notify(L('The percentages must be whole numbers that add up to 100.', 'يجب أن تكون النسب أعداداً صحيحة مجموعها ١٠٠.', 'Les pourcentages doivent être des nombres entiers dont la somme fait 100.')); }
    else weights = null;
  }
  const pick = (document.querySelector('input[name=cColor]:checked') || {}).value;
  const d = { ...(COURSE_PALETTE.includes(pick) ? { color: pick } : {}), title: title.slice(0, 120), description: val('cDesc').slice(0, 2000), skills: lines(val('cSkills'), 20, 80), grade: val('cGrade'), class: val('cClass'), published: val('cPub') === 'yes', ...(uniMode() ? { credits: Math.max(0, Math.min(20, Number(val('cCredits')) || 0)), semester: val('cSem').trim().slice(0, 40) } : {}), ...(weights !== undefined ? { weights } : {}), updatedBy: uid(), updatedAt: F.serverTimestamp() };
  closeModal();
  await guard(async () => {
    if (id === 'new') { const ref = await F.addDoc(scol('courses'), { ...d, teacherId: uid(), teacherName: me.name || '', createdAt: F.serverTimestamp() }); openCourseView(ref.id); }
    else await F.updateDoc(sdoc('courses', id), d);
  });
}
function openCourseView(id) {
  stopView(); openCourse = id; openLesson = null; openAssign = null; courseTab = 'classwork'; page = 'course';
  const q = [F.where('courseId', '==', id)];
  if (!canTeach()) q.push(F.where('published', '==', true));
  viewSub(F.query(scol('lessons'), ...q), s => { S_lessons = list(s).filter(x => canTeach() || released(x)).sort((a, b) => (a.order || 0) - (b.order || 0)); });
  render(); window.scrollTo(0, 0);
}
function canEditCourse(c) { return c && (isAdmin() || (isTeacher() && teachesCourse(c, true))); }
// Course settings (title, class, grading) stay with the admin and the course's main teacher.
function canSetupCourse(c) { return c && (isAdmin() || (isTeacher() && c.teacherId === uid())); }

/* ---------- reuse a course, release dates, "opens after", certificates ---------- */
// Copy a course, its lessons, tasks and quizzes (with answer keys) to another class, as drafts with no student work.
async function copyCourse(id) {
  const c = S.courses.find(x => x.id === id); if (!c) return;
  const g = val('cpGrade'), k = val('cpClass');
  if (!g || !k) return;
  closeModal(); modal(`<p role="status">${L('Copying…', 'جارٍ النسخ…', 'Copie…')}</p>`);
  try {
    const { id: _i, feedId, createdAt, coTeachers: _co, subs: _sb, ...rest } = c;
    const ref = await F.addDoc(scol('courses'), { ...rest, title: (c.title + (g === c.grade && k === c.class ? ' ' + L('(copy)', '(نسخة)', '(copie)') : '')).slice(0, 120), grade: g, class: k, published: false, teacherId: uid(), teacherName: me.name || '', createdAt: F.serverTimestamp() });
    const ls = await F.getDocs(F.query(scol('lessons'), F.where('courseId', '==', id)));
    for (const d of ls.docs) await F.addDoc(scol('lessons'), { ...d.data(), courseId: ref.id, grade: g, class: k, published: false });
    const as = await F.getDocs(F.query(scol('assignments'), F.where('courseId', '==', id)));
    const idMap = {};
    for (const d of as.docs) {
      const a = d.data(); delete a.after;
      const nr = await F.addDoc(scol('assignments'), { ...a, courseId: ref.id, grade: g, class: k, published: false, createdBy: uid(), createdAt: F.serverTimestamp() });
      idMap[d.id] = nr.id;
      if (a.type === 'quiz') { const key = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', d.id)); if (key.exists()) await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', nr.id), { ...key.data(), courseId: ref.id, updatedBy: uid(), updatedAt: F.serverTimestamp() }); }
    }
    for (const d of as.docs) { const after = d.data().after; if (after && idMap[after]) await F.updateDoc(sdoc('assignments', idMap[d.id]), { after: idMap[after] }); }
    logAct('copy course', `${c.title} → ${g} ${k}`);
    closeModal(); notify(L(`Copied ${ls.size} lessons and ${as.size} tasks and quizzes. Everything is a draft until you publish it.`, `نُسخ ${ls.size} درساً و${as.size} واجباً واختباراً. كلها مسودات حتى تنشريها.`, `${ls.size} leçons et ${as.size} devoirs copiés, en brouillon.`));
    openCourseView(ref.id);
  } catch (e) { console.warn(e); closeModal(); notify(t('writeErr')); }
}
function copyCourseFields(c) {
  if (!c.id) return '';
  return `<details style="margin-top:12px"><summary>${L('Copy to another class', 'نسخ إلى فصل آخر', 'Copier vers une autre classe')}</summary><p class="hint">${L('Copies the lessons, tasks and quizzes with their answers, as drafts. No student work is copied.', 'ينسخ الدروس والواجبات والاختبارات بإجاباتها كمسودات، دون أي عمل للطلاب.', 'Copie leçons, devoirs et quiz en brouillon, sans travaux d’élèves.')}</p>
  <div class="formgrid">${formSelect(t('grade'), 'cpGrade', GR(), c.grade)}${formSelect(t('class'), 'cpClass', CL(), c.class)}</div><button type="button" class="secondary" onclick="copyCourse('${esc(c.id)}')">⧉ ${L('Copy the course', 'انسخي المقرر', 'Copier le cours')}</button></details>`;
}
// Students see a lesson or task only from its release date; a task can wait until another one is handed in.
const released = x => !x.releaseOn || x.releaseOn <= today();
function afterDone(a) { if (!a.after) return true; const s = S.subs.find(x => x.assignmentId === a.after && x.studentId === uid()); return !!(s && s.status !== 'retake'); }
function releaseFields(x, isAssign) {
  const others = isAssign ? S.assignments.filter(a => a.courseId === openCourse && a.id !== x.id) : [];
  return `<div class="formgrid">${formInput(L('Students see it from (optional)', 'يظهر للطلاب ابتداءً من (اختياري)', 'Visible à partir du (facultatif)'), isAssign ? 'aRel' : 'lRel', x.releaseOn || '', 'date')}
  ${isAssign && others.length ? formSelect(L('Opens after this is handed in (optional)', 'يُفتح بعد تسليم (اختياري)', 'S’ouvre après la remise de (facultatif)'), 'aAfter', ['', ...others.map(a => a.id)], x.after || '', v => v ? (others.find(a => a.id === v) || {}).title || v : '—') : ''}</div>`;
}
function printCertificate(courseId, studentId) {
  const c = S.courses.find(x => x.id === courseId) || (S.kidCourses[studentId] || []).find(x => x.id === courseId);
  const stu = studentId === uid() ? me : (S.users.find(u => u.id === studentId) || S.kids[studentId] || {});
  if (!c) return;
  const w = window.open('', '_blank'); if (!w) return notify(L('Allow pop-ups to print the certificate.', 'اسمحي بالنوافذ المنبثقة لطباعة الشهادة.', 'Autorisez les fenêtres pour imprimer.'));
  const rtl = lang === 'ar';
  w.document.write(`<!doctype html><html lang="${lang}" dir="${rtl ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(L('Certificate', 'شهادة', 'Certificat'))}</title><style>body{font-family:Fredoka,Arial,sans-serif;margin:0}@page{size:A4 landscape;margin:0}.c{box-sizing:border-box;width:297mm;height:209mm;padding:22mm;border:14px solid #277a4d;outline:4px solid #f6d745;outline-offset:-26px;text-align:center;display:flex;flex-direction:column;justify-content:center;gap:10px;color:#1f2a24}h1{font-size:44px;margin:0;color:#277a4d}.n{font-size:40px;font-weight:700;margin:16px 0;border-bottom:2px solid #ccc;display:inline-block;padding:0 40px}.s{font-size:20px}.f{display:flex;justify-content:space-around;margin-top:40px;font-size:16px}.f div{border-top:1px solid #555;padding-top:6px;min-width:200px}</style></head><body><div class="c">
  <div class="s">${esc(school ? school.name : '')}</div><h1>${esc(L('Certificate of completion', 'شهادة إتمام', 'Certificat de réussite'))}</h1><div class="s">${esc(L('This certifies that', 'تُمنح هذه الشهادة إلى', 'Décerné à'))}</div><div><span class="n">${esc(stu.name || '')}</span></div>
  <div class="s">${esc(L('has completed the course', 'لإتمام مقرر', 'pour avoir terminé le cours'))} <b>${esc(c.title)}</b> · ${esc(c.grade)} ${esc(c.class)}</div>
  <div class="f"><div>${esc(c.teacherName || '')}</div><div>${esc(new Date().toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</div></div><div class="s" style="margin-top:18px;font-size:13px;color:#666">Pathways LMS</div></div><script>setTimeout(()=>print(),400)</script></body></html>`);
  w.document.close();
}
// A course counts as complete when every published task is marked or excused and the course mark is 60% or more.
function courseComplete(c, assigns, subs) {
  const as = assigns.filter(a => a.courseId === c.id && a.published !== false && released(a));
  if (!as.length) return false;
  const r = G.courseResult(as, subs, { asOf: today(), weights: G.weightsFor(c, school) });
  return r.missing === 0 && r.waiting === 0 && as.every(a => subs.find(x => x.assignmentId === a.id && (x.status === 'marked' || x.status === 'excused'))) && r.pct !== null && r.pct >= 60;
}
function certificateButtons(assigns, subs, courses, studentId) {
  const done = courses.filter(c => courseComplete(c, assigns, subs));
  if (!done.length) return '';
  return `<div class="panel"><h2>🎓 ${L('Certificates', 'الشهادات', 'Certificats')}</h2>${done.map(c => `<button class="secondary" onclick="printCertificate('${esc(c.id)}','${esc(studentId)}')">🖨 ${esc(c.title)}</button>`).join(' ')}</div>`;
}

/* ---------- class discussion and questions ---------- */
// One board per course. Students and staff post questions and replies; the teacher can mark an answer and remove posts.
// Only the newest 40 posts load, so the board adds little to the free daily limit.
let S_posts = [], postsKey = '';
function watchPosts(c) {
  if (postsKey === c.id) return; postsKey = c.id; S_posts = [];
  // students ask only for their own class's posts, which is what the security rules allow them to read
  const cls0 = canTeach() ? [] : [F.where('grade', '==', c.grade), F.where('class', '==', c.class)];
  viewSub(F.query(scol('posts'), F.where('courseId', '==', c.id), ...cls0, F.orderBy('at', 'desc'), F.limit(40)), s => { S_posts = list(s); });
}
function discussionTab(c) {
  watchPosts(c);
  const top = S_posts.filter(p => !p.parentId), replies = id => S_posts.filter(p => p.parentId === id).sort((a, b) => (a.at && b.at ? a.at.seconds - b.at.seconds : 0));
  const canMod = canEditCourse(c);
  const one = (p, isReply) => `<div class="${isReply ? 'reply' : 'post'}"${p.answer ? ' style="border-inline-start:4px solid var(--rgreen)"' : ''}><div class="row space"><b>${esc(p.authorName)}${p.role !== 'student' ? ` <span class="pill">${esc(roleLabel(p.role))}</span>` : ''}${p.answer ? ` <span class="pill">✓ ${L('Answer', 'الإجابة', 'Réponse')}</span>` : ''}</b><span class="hint">${p.at && p.at.toDate ? esc(p.at.toDate().toLocaleDateString(lang)) : ''}</span></div>
    <p dir="auto">${esc(p.text).replace(/\n/g, '<br>')}</p><div class="row">${isReply && canMod ? `<button class="tablebtn secondary" onclick="markAnswer('${esc(p.id)}',${!p.answer})">${p.answer ? L('Not the answer', 'ليست الإجابة', 'Pas la réponse') : '✓ ' + L('Mark as answer', 'اعتمادها إجابة', 'Marquer comme réponse')}</button>` : ''}${canMod || p.authorId === uid() ? `<button class="tablebtn warn" onclick="deletePost('${esc(p.id)}')">${t('del')}</button>` : ''}${p.authorId !== uid() ? trLink(p.text) : ''}</div></div>`;
  return `<div class="panel"><h2>💬 ${L('Questions and discussion', 'الأسئلة والنقاش', 'Questions et discussion')}</h2><p class="hint">${L('Ask a question about the lessons or the work. Everyone in this class can read it. Be kind, and keep personal matters to Messages.', 'اسألي عن الدروس أو الأعمال. يقرأ السؤال كل من في الفصل. كوني لطيفة، واتركي الأمور الشخصية للرسائل.', 'Posez vos questions sur le cours. Toute la classe peut lire.')}</p>
  <div class="field"><textarea id="pNew" maxlength="2000" aria-label="${L('Your question', 'سؤالك', 'Votre question')}" placeholder="${L('Your question…', 'سؤالك…', 'Votre question…')}"></textarea></div><button onclick="addPost('')">${L('Post', 'نشر', 'Publier')}</button></div>
  ${top.map(p => `<div class="panel">${one(p, false)}${replies(p.id).map(r => one(r, true)).join('')}<div class="row" style="margin-top:8px"><input id="pr_${esc(p.id)}" class="grow" maxlength="2000" aria-label="${L('Reply', 'رد', 'Répondre')}" placeholder="${L('Reply…', 'ردّ…', 'Répondre…')}"><button class="secondary" onclick="addPost('${esc(p.id)}')">${L('Reply', 'رد', 'Répondre')}</button></div></div>`).join('') || `<div class="panel empty">${L('No questions yet', 'لا أسئلة بعد', 'Aucune question')}</div>`}`;
}
async function addPost(parentId) {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const text = (parentId ? val('pr_' + parentId) : val('pNew')).trim(); if (!text) return;
  await guard(() => F.addDoc(scol('posts'), { courseId: c.id, grade: c.grade, class: c.class, parentId: parentId || '', text: text.slice(0, 2000), authorId: uid(), authorName: String(me.name || '').slice(0, 100), role: me.role, answer: false, at: F.serverTimestamp() }));
}
async function markAnswer(id, on) { await guard(() => F.updateDoc(sdoc('posts', id), { answer: !!on })); }
function deletePost(id) { ask(L('Delete this post?', 'حذف هذه المشاركة؟', 'Supprimer ce message ?'), () => guard(() => F.deleteDoc(sdoc('posts', id)))); }

/* ---------- one course ---------- */
function coursePage() {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return `<p class="muted">${t('loading')}</p>`;
  const editable = canEditCourse(c);
  const tabs = canTeach() ? ['stream', 'classwork', 'discuss', 'people', 'grades'] : isParent() ? ['stream', 'classwork', 'grades'] : ['stream', 'classwork', 'discuss', 'grades'];
  const tabName = k => ({ stream: L('Stream', 'المستجدات', 'Fil'), classwork: L('Classwork', 'أعمال الفصل', 'Travaux'), people: L('People', 'الأشخاص', 'Personnes'), discuss: L('Questions', 'الأسئلة', 'Questions'), grades: L('Grades', 'الدرجات', 'Notes') })[k];
  if (!tabs.includes(courseTab)) courseTab = 'classwork';
  let body = '';
  if (openLesson) body = lessonView(c, editable);
  else if (openAssign) body = assignView(c, editable);
  else if (courseTab === 'stream') body = courseStream(c);
  else if (courseTab === 'people') body = coursePeople(c);
  else if (courseTab === 'discuss') body = discussionTab(c);
  else if (courseTab === 'grades') body = courseGrades(c);
  else body = classwork(c, editable);
  return `<p class="no-print"><a href="#" onclick="go('courses');return false">← ${navLabel('courses')}</a></p>`
    + `<div class="coursebanner" style="--cc:${courseColor(c)};--ci:${courseInk(c)}"><div><h1>${esc(c.title)}</h1><div>${esc(c.grade)} · ${esc(c.class)}${c.teacherName ? ' · ' + esc(c.teacherName) : ''}${uniMode() && credits(c) ? ` · ${credits(c)} ${L('credit hours', 'ساعات معتمدة', 'crédits')}` : ''}${uniMode() && c.semester ? ' · ' + esc(c.semester) : ''}</div>${staffLine(c)}${c.description ? `<p>${esc(c.description)}</p>` : ''}</div>${canSetupCourse(c) ? `<button class="secondary" onclick="editCourse('${esc(c.id)}')">${t('edit')}</button>` : ''}</div>`
    + (isTeacher() && subNow(c) ? `<div class="notice">${subNote(c)}</div>` : '')
    + `<div class="tabs coursetabs">${tabs.map(k => `<button class="${courseTab === k && !openLesson && !openAssign ? 'active' : ''}" onclick="setCourseTab('${k}')">${tabName(k)}</button>`).join('')}</div>` + body;
}
function setCourseTab(k) { courseTab = k; openLesson = null; openAssign = null; editing = null; S_key = null; render(); }
function lessonsList(c, editable) {
  return `<div class="panel">${editable ? `<div class="row space"><h2>${L('Lessons', 'الدروس', 'Leçons')}</h2><button onclick="editLesson('new')">+ ${L('Add lesson', 'إضافة درس', 'Ajouter une leçon')}</button></div>` : ''}
  ${S_lessons.map((l, i) => `<div class="item lessonrow" onclick="showLesson('${esc(l.id)}')"><div class="row space"><strong>${i + 1}. ${esc(l.title)}</strong>${l.published ? '' : `<span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>`}</div></div>`).join('') || `<div class="empty">${L('No lessons yet', 'لا توجد دروس بعد', 'Aucune leçon')}</div>`}</div>`;
}
function showLesson(id) { openLesson = id; render(); window.scrollTo(0, 0); }
function youtubeId(url) { const m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; }
function safeUrl(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
function lessonView(c, editable) {
  const l = S_lessons.find(x => x.id === openLesson); if (!l) return '';
  if (l.kind === 'material') return `<div class="panel lesson"><div class="row space"><h2>📎 ${esc(l.title)}</h2>${editable ? `<button class="secondary" onclick="editMaterial('${esc(l.id)}')">${t('edit')}</button>` : ''}</div>${l.unit ? `<div class="hint">${esc(l.unit)}</div>` : ''}${l.body ? `<div class="lessonbody">${esc(l.body).replace(/\n/g, '<br>')}</div>` : ''}${appsBlock(l.links)}<p><button class="secondary" onclick="setCourseTab('classwork')">← ${L('Classwork', 'أعمال الفصل', 'Travaux')}</button></p></div>`;
  const yt = youtubeId(l.video);
  const links = String(l.links || '').split('\n').map(s => s.trim()).filter(Boolean).map(s => { const parts = s.split('|'); const url = safeUrl(parts.length > 1 ? parts[1] : parts[0]); return url ? `<li><a href="${esc(url)}" target="_blank" rel="noopener">${esc(parts.length > 1 ? parts[0] : url)}</a></li>` : ''; }).join('');
  return `<div class="panel lesson"><div class="row space"><h2>${esc(l.title)}</h2>${editable ? `<div class="row"><button onclick="presentLesson('${esc(l.id)}')">▶ ${L('Present as slides', 'عرض كشرائح', 'Présenter')}</button><button class="secondary" onclick="downloadLessonPptx('${esc(l.id)}')">⬇ PowerPoint</button><button class="secondary" onclick="editLesson('${esc(l.id)}')">${t('edit')}</button><button class="warn" onclick="deleteLesson('${esc(l.id)}')">${t('del')}</button></div>` : ''}</div>
  ${yt ? `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="video" allowfullscreen loading="lazy"></iframe></div>` : (safeUrl(l.video) ? `<p><a href="${esc(safeUrl(l.video))}" target="_blank" rel="noopener">▶ ${L('Watch video', 'مشاهدة الفيديو', 'Voir la vidéo')}</a></p>` : '')}
  ${l.objective ? `<div class="objective">🎯 <b>${L('Goal', 'الهدف', 'Objectif')}:</b> ${esc(l.objective)}</div>` : ''}
  ${E2_STEPS().filter(s => l.e2 && l.e2[s.k]).map((s, i) => `<div class="e2step e2-${s.k}"><span class="e2num">${i + 1}</span><div><b>${s.n}</b><div>${esc(l.e2[s.k]).replace(/\n/g, '<br>')}</div></div></div>`).join('')}
  ${(l.criteria || []).length ? `<div class="criteria"><b>${L('Success criteria', 'معايير النجاح', 'Critères de réussite')}</b>${l.criteria.map((x, i) => `<label class="crit"><input type="checkbox" ${critDone(l.id, i) ? 'checked' : ''} onchange="critTick('${esc(l.id)}',${i},this.checked)"> ${esc(x)}</label>`).join('')}<span class="hint">${L('Tick what you can do now. Only you see these ticks.', 'ضعي علامة على ما تستطيعين فعله الآن. لا يرى هذه العلامات غيرك.', 'Cochez ce que vous savez faire. Vous seul voyez ces coches.')}</span></div>` : ''}
  ${editable && l.diff && (l.diff.support || l.diff.extension) ? `<div class="formgrid teachernote">${l.diff.support ? `<div><b>${L('Support', 'الدعم', 'Soutien')}</b><div>${esc(l.diff.support).replace(/\n/g, '<br>')}</div></div>` : ''}${l.diff.extension ? `<div><b>${L('Extension', 'الإثراء', 'Approfondissement')}</b><div>${esc(l.diff.extension).replace(/\n/g, '<br>')}</div></div>` : ''}</div>` : ''}
  ${editable && (l.levers || []).length ? `<p class="hint">${L('Engagement levers', 'روافع الانخراط', 'Leviers')}: ${LEVERS().filter(([k]) => l.levers.includes(k)).map(([, n]) => `<span class="pill">${n}</span>`).join(' ')}</p>` : ''}
  ${l.body ? `<div class="lessonbody">${esc(l.body).replace(/\n/g, '<br>')}</div>` : ''}
  ${l.links ? `<h3>${L('Apps and resources', 'التطبيقات والمصادر', 'Applis et ressources')}</h3>${appsBlock(l.links)}` : ''}
  <p><button class="secondary" onclick="setCourseTab('lessons')">← ${L('All lessons', 'كل الدروس', 'Toutes les leçons')}</button></p></div>`;
}
const E2_STEPS = () => [
  { k: 'hook', n: L('Hook', 'التمهيد', 'Accroche'), tip: L('Show one example. Ask: what do you notice?', 'اعرضي مثالاً واحداً واسألي: ماذا تلاحظون؟', 'Montrez un exemple. Demandez : que remarquez-vous ?') },
  { k: 'teach', n: L('Teach', 'الشرح', 'Enseigner'), tip: L('Model one small step and explain your thinking.', 'نمذجي خطوة صغيرة واشرحي طريقة تفكيرك.', 'Modélisez une petite étape et expliquez votre raisonnement.') },
  { k: 'practice', n: L('Practice', 'التطبيق', 'Pratiquer'), tip: L('Try together, then invite an independent attempt.', 'جرّبوا معاً ثم ادعي الطلاب لمحاولة مستقلة.', 'Essayez ensemble, puis une tentative autonome.') },
  { k: 'connect', n: L('Connect', 'الربط', 'Relier'), tip: L('Find one use for this learning outside the lesson.', 'اربطي التعلّم باستخدام واحد خارج الدرس.', 'Trouvez un usage hors de la leçon.') },
  { k: 'reflect', n: L('Reflect', 'التأمل', 'Réfléchir'), tip: L('Ask what is clearer now and what still needs practice.', 'اسألي: ما الذي اتضح الآن؟ وما الذي يحتاج تدريباً؟', 'Qu’est-ce qui est plus clair ? Que faut-il encore pratiquer ?') }
];
// Phrase ideas from the E² Teaching Framework (5-Part Blueprint, Pillar 1). A tap adds one to the step.
const E2_IDEAS = {
  hook: ['Show one image and ask: "What do you notice? What do you wonder?"', 'Start with a story from the sīrah or a scholar’s life that opens the topic.', 'Pose a question they cannot yet answer, and promise we’ll answer it together.'],
  teach: ['I model first, thinking aloud step by step. Then we do one together. Then they try.', 'Chunk into three parts; check understanding after each chunk before moving on.', 'Anchor the new idea to a known idea: "This is like… except…"'],
  practice: ['Guided practice (3 together), then partner practice (3), then independent (3).', 'Pair-share: each student explains the idea in their own words to a partner.', 'Worked example with one mistake: students find and correct it.'],
  connect: ['Where do you see this at home, in the masjid, in the market?', 'Which of Allah’s Names does this knowledge point to?', 'Ask a parent tonight where this comes up in their work.'],
  reflect: ['Exit ticket: "Today I learned… and I’m still wondering…"', '3-2-1: 3 things I learned, 2 questions I have, 1 thing I’ll try.', 'Self-rate 1 to 5 on the objective and write what you’d need to reach 5.']
};
function useIdea(k, i) { const el = document.getElementById('e2_' + k), x = (E2_IDEAS[k] || [])[i]; if (!el || !x) return; el.value = el.value.trim() ? el.value.trim() + '\n' + x : x; el.focus(); }
const E2_STARTERS = [
  { id: 'letters', t: 'Arabic: notice the dots', o: 'Distinguish ب ت ث by their dot patterns.', hook: 'Look at ب ت ث. What stays the same? What changes?', teach: 'Point to each letter and name its dots: one below, two above, three above.', practice: 'Find the letter with one dot below, then the letter with two dots above. Draw your own examples.', connect: 'Find these letters in your name or in a word around you.', reflect: 'Which letter is easiest to remember? Which still confuses you?' },
  { id: 'science', t: 'Science: observe a plant', o: 'Separate an observation from a question about a plant.', hook: 'Look carefully at a plant or a picture of one.', teach: 'An observation is something you can see; a question is something you want to find out.', practice: 'Describe two things you can actually see. Then write one question you would like to investigate.', connect: 'Which plants do you see at home or on the way to school?', reflect: 'Did you treat any guess as an observation?' },
  { id: 'maths', t: 'Mathematics: explain your strategy', o: 'Explain one way to solve a simple addition problem.', hook: 'How many ways can you solve 8 + 7?', teach: 'Model one strategy: make 10 first (8 + 2), then add the rest (10 + 5).', practice: 'Choose a way to solve 8 + 7. Draw, use objects or write. Explain your steps.', connect: 'Where do you add numbers in everyday life?', reflect: 'Can you check your answer in another way?' }
];
function applyStarter(id) {
  const s = E2_STARTERS.find(x => x.id === id); if (!s) return;
  const set = (i, v) => { const el = document.getElementById(i); if (el && !el.value) el.value = v; };
  set('lTitle', s.t); set('lObj', s.o); ['hook', 'teach', 'practice', 'connect', 'reflect'].forEach(k => set('e2_' + k, s[k]));
}
function editMaterial(id) {
  const l = id === 'new' ? {} : (S_lessons.find(x => x.id === id) || {});
  modal(`<h2>📎 ${id === 'new' ? L('Add material', 'إضافة مادة', 'Ajouter un support') : t('edit')}</h2>
  <p class="hint">${L('For readings, worksheets, videos and slides the class keeps using. Put each file in Google Drive, share it so the class can view it, and paste the link here.', 'للقراءات وأوراق العمل والفيديوهات والشرائح التي يرجع إليها الفصل. ضعي كل ملف في Google Drive وشاركيه ليشاهده الفصل، ثم الصقي الرابط هنا.', 'Lectures, fiches, vidéos et diaporamas : mettez chaque fichier dans Google Drive, partagez-le avec la classe et collez le lien ici.')}</p>
  ${formInput(t('title'), 'mtTitle', l.title || '', 'text', 'maxlength="160" placeholder="' + esc(L('e.g. Unit 3 worksheets', 'مثال: أوراق عمل الوحدة ٣', 'ex. Fiches unité 3')) + '"')}
  ${unitField('mtUnit', l.unit)}
  <div class="field"><label for="mtLinks">${L('Files and links, one per line', 'الملفات والروابط، رابط في كل سطر', 'Fichiers et liens, un par ligne')}</label><span class="hint">${L('To name one: Name | https://link', 'للتسمية: الاسم | https://الرابط', 'Pour nommer : Nom | https://lien')}</span><textarea id="mtLinks" style="min-height:120px" placeholder="${esc('Worksheet 1 | https://docs.google.com/document/d/…')}">${esc(l.links || '')}</textarea>${upBtn('mtLinks')}</div>
  ${formArea(L('Note for students (optional)', 'ملاحظة للطلاب (اختياري)', 'Note pour les élèves (facultatif)'), 'mtBody', l.body)}
  ${formSelect(L('Visible to students?', 'ظاهر للطلاب؟', 'Visible aux élèves ?'), 'mtPub', ['yes', 'no'], l.published === false ? 'no' : 'yes', v => v === 'yes' ? L('Published', 'منشور', 'Publié') : L('Draft', 'مسودة', 'Brouillon'))}
  <div class="row"><button onclick="saveMaterial('${esc(id)}')">${t('save')}</button>${id !== 'new' ? `<button class="warn" onclick="deleteLesson('${esc(id)}')">${L('Delete', 'حذف', 'Supprimer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveMaterial(id) {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const title = val('mtTitle').trim(); if (!title) return notify(t('titleReq'));
  const links = val('mtLinks').split('\n').map(x => x.trim()).filter(Boolean);
  const badLine = links.findIndex(x => !appFor(x));
  if (badLine >= 0) return notify(L(`Line ${badLine + 1} needs a link that starts with https://`, `السطر ${badLine + 1} يحتاج رابطاً يبدأ بـ https://`, `La ligne ${badLine + 1} doit contenir un lien https://`));
  const d = { courseId: c.id, grade: c.grade, class: c.class, kind: 'material', title: title.slice(0, 160), unit: val('mtUnit').trim().slice(0, 80), body: val('mtBody').slice(0, 20000), links: links.join('\n').slice(0, 4000), published: val('mtPub') === 'yes', order: id === 'new' ? 900 + S_lessons.length : (S_lessons.find(x => x.id === id) || {}).order || 900, updatedBy: uid(), updatedAt: F.serverTimestamp() };
  closeModal();
  await guard(() => id === 'new' ? F.addDoc(scol('lessons'), { ...d, createdBy: uid(), createdAt: F.serverTimestamp() }) : F.updateDoc(sdoc('lessons', id), d));
}
function editLesson(id, preset) {
  if (id !== 'new' && (S_lessons.find(x => x.id === id) || {}).kind === 'material') return editMaterial(id);
  const l = id === 'new' ? (preset || {}) : (S_lessons.find(x => x.id === id) || {});
  modal(`<h2>${id === 'new' ? L('Add lesson', 'إضافة درس', 'Ajouter une leçon') : t('edit')}</h2>
  ${formInput(t('title'), 'lTitle', l.title, 'text', 'maxlength="160"')}
  ${id === 'new' && !preset ? formSelect(L('Start from an E² example (optional)', 'ابدئي من نموذج E² (اختياري)', 'Partir d’un exemple E² (facultatif)'), 'lStarter', ['', ...E2_STARTERS.map(s => s.id)], '', v => v ? E2_STARTERS.find(s => s.id === v).t : '—', 'onchange="applyStarter(this.value)"') : ''}
  ${unitField('lUnit', l.unit)}
  ${formInput(L('Learning objective', 'هدف التعلّم', 'Objectif d’apprentissage'), 'lObj', l.objective || '', 'text', 'maxlength="300"')}${idea('lObj', 'objective', 'replace')}
  ${formInput(L('Video link (YouTube or any link)', 'رابط الفيديو (يوتيوب أو أي رابط)', 'Lien vidéo (YouTube ou autre)'), 'lVideo', l.video || '', 'url')}
  <div class="row"><button type="button" class="secondary" onclick="openAI('lesson')">✨ ${L('Draft with AI', 'مسودة بالذكاء الاصطناعي', 'Brouillon avec l’IA')}</button></div><div id="aiBoxlesson"></div>
  <div class="e2edit"><div class="e2title">E² · ${L('Engaging & Effective lesson flow', 'تسلسل الدرس الجاذب والفعّال', 'Déroulé de leçon engageant et efficace')}</div>
  ${E2_STEPS().map(s => `<div class="field"><label for="e2_${s.k}">${s.n}</label><textarea id="e2_${s.k}" placeholder="${esc(s.tip)}">${esc((l.e2 || {})[s.k] || '')}</textarea><div class="ideas">${(E2_IDEAS[s.k] || []).map((x, i) => `<button type="button" class="idea" onclick="useIdea('${s.k}',${i})">+ ${esc(x)}</button>`).join('')}</div></div>`).join('')}
  <div class="field"><label for="lCrit">${L('Success criteria — “I can…”, one per line', 'معايير النجاح — «أستطيع…»، معيار في كل سطر', 'Critères de réussite — « Je peux… », un par ligne')}</label>${idea('lCrit', 'criteria')}<textarea id="lCrit" placeholder="${L('I can name the three letters by their dots', 'أستطيع تسمية الحروف الثلاثة من نقاطها', 'Je peux nommer les trois lettres')}">${esc((l.criteria || []).join('\n'))}</textarea></div>
  <div class="e2title">${L('Differentiation (Pillar 2)', 'التمايز (الركيزة ٢)', 'Différenciation (pilier 2)')}</div>
  <div class="formgrid"><div class="field"><label for="lSupport">${L('Support for struggling learners', 'دعم المتعثرين', 'Soutien aux élèves en difficulté')}</label>${idea('lSupport', 'support')}<textarea id="lSupport">${esc((l.diff || {}).support || '')}</textarea></div><div class="field"><label for="lExtend">${L('Extension for advanced learners', 'إثراء للمتقدمين', 'Approfondissement')}</label>${idea('lExtend', 'extension')}<textarea id="lExtend">${esc((l.diff || {}).extension || '')}</textarea></div></div>
  <div class="e2title">${L('Engagement levers (Pillar 3)', 'روافع الانخراط (الركيزة ٣)', 'Leviers d’engagement (pilier 3)')}</div>
  <div class="row wrap">${LEVERS().map(([k, n]) => `<label class="chip"><input type="checkbox" id="lev_${k}" ${(l.levers || []).includes(k) ? 'checked' : ''}> ${n}</label>`).join('')}</div></div>
  ${formArea(L('Extra notes for students (optional)', 'ملاحظات إضافية للطلاب (اختياري)', 'Notes supplémentaires (facultatif)'), 'lBody', l.body)}
  <div class="field"><label for="lLinks">${L('Apps and resources: paste links, one per line', 'التطبيقات والمصادر: الصقي الروابط، رابط في كل سطر', 'Applis et ressources : un lien par ligne')}</label><span class="hint">${L('YouTube, Google Drive, Docs, Slides, Forms, Canva, GeoGebra and Desmos open inside the lesson. Wordwall, Quizizz, Kahoot, Padlet and others show as big buttons. To name one: Name | https://link', 'يفتح داخل الدرس: يوتيوب وGoogle Drive وDocs وSlides وForms وCanva وGeoGebra وDesmos. وتظهر Wordwall وQuizizz وKahoot وPadlet وغيرها كأزرار كبيرة. للتسمية: الاسم | https://الرابط', 'YouTube, Drive, Docs, Slides, Forms, Canva, GeoGebra, Desmos s’ouvrent dans la leçon ; les autres en gros boutons.')}</span><textarea id="lLinks">${esc(l.links || '')}</textarea>${upBtn('lLinks')}</div>
  ${releaseFields(l, false)}
  <div class="formgrid">${formInput(L('Order', 'الترتيب', 'Ordre'), 'lOrder', l.order ?? S_lessons.length + 1, 'number')}${formSelect(L('Visible to students?', 'ظاهر للطلاب؟', 'Visible aux élèves ?'), 'lPub', ['yes', 'no'], l.published === false ? 'no' : 'yes', v => v === 'yes' ? L('Published', 'منشور', 'Publié') : L('Draft', 'مسودة', 'Brouillon'))}</div>
  <div class="row"><button onclick="saveLesson('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveLesson(id) {
  const c = S.courses.find(x => x.id === openCourse);
  const title = val('lTitle').trim(); if (!title) return notify(t('titleReq'));
  const e2 = {}; E2_STEPS().forEach(s => { e2[s.k] = val('e2_' + s.k).slice(0, 4000); });
  const d = { releaseOn: val('lRel') || '', courseId: c.id, grade: c.grade, class: c.class, title: title.slice(0, 160), unit: val('lUnit').trim().slice(0, 80), objective: val('lObj').slice(0, 300), e2, criteria: lines(val('lCrit'), 8, 200), diff: { support: val('lSupport').slice(0, 2000), extension: val('lExtend').slice(0, 2000) }, levers: LEVERS().map(([k]) => k).filter(k => document.getElementById('lev_' + k) && document.getElementById('lev_' + k).checked), video: val('lVideo').trim().slice(0, 500), body: val('lBody').slice(0, 20000), links: val('lLinks').slice(0, 4000), order: Number(val('lOrder')) || 0, published: val('lPub') === 'yes', updatedBy: uid(), updatedAt: F.serverTimestamp() };
  closeModal();
  await guard(() => id === 'new' ? F.addDoc(scol('lessons'), d) : F.updateDoc(sdoc('lessons', id), d));
}
function deleteLesson(id) { ask(L('Delete this lesson?', 'حذف هذا الدرس؟', 'Supprimer cette leçon ?'), async () => { if (await guard(() => F.deleteDoc(sdoc('lessons', id)))) { openLesson = null; render(); } }); }

/* ---------- assignments ---------- */
function assignList(c, editable) {
  const items = S.assignments.filter(a => a.courseId === c.id && (canTeach() || released(a))).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  return `<div class="panel">${editable ? `<div class="row space"><h2>${L('Assignments & quizzes', 'التكليفات والاختبارات', 'Devoirs et quiz')}</h2><div class="row"><button onclick="editAssign('new','task')">+ ${L('Assignment', 'تكليف', 'Devoir')}</button><button onclick="editAssign('new','quiz')">+ ${L('Quiz', 'اختبار', 'Quiz')}</button></div></div>` : ''}
  ${items.map(a => { const sub = isStudent() ? subFor(a.id, uid()) : null; const n = S.subs.filter(x => x.assignmentId === a.id).length;
    return `<div class="item lessonrow" onclick="showAssign('${esc(a.id)}')"><div class="row space"><strong>${a.type === 'quiz' ? '📝' : '📄'} ${esc(a.title)}</strong>${a.published ? '' : `<span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>`}</div>
    <div class="hint">${L('Due', 'التسليم', 'Pour le')} ${fmtDate(a.due)} · ${a.points || 0} ${L('pts', 'درجة', 'pts')}${isStudent() ? ' · ' + (afterDone(a) ? subStatus(a, sub) : '🔒 ' + L('Opens after', 'يُفتح بعد', 'S’ouvre après') + ' ' + esc((S.assignments.find(x => x.id === a.after) || {}).title || '')) : canTeach() ? ` · ${n} ${L('submitted', 'تم التسليم', 'rendus')}${a.releaseOn && a.releaseOn > today() ? ' · ' + L('shows from', 'يظهر من', 'visible dès') + ' ' + fmtDate(a.releaseOn) : ''}${a.after ? ' · 🔒' : ''}` : ''}</div></div>`; }).join('') || `<div class="empty">${L('Nothing here yet', 'لا شيء بعد', 'Rien pour le moment')}</div>`}${histNote()}</div>`;
}
function subStatus(a, sub) {
  if (!sub) return isLate(a) ? `<span class="pill red">${L('Missing', 'لم يُسلَّم', 'Manquant')}</span>` : `<span class="pill gold">${L('To do', 'مطلوب', 'À faire')}</span>`;
  if (sub.status === 'excused') return `<span class="pill">${L('Excused', 'معذور', 'Excusé')}</span>`;
  if (sub.status === 'marked') return `<span class="pill">${sub.score}/${a.points || 0}${sub.exception ? ' ✱' : ''}</span>`;
  if (sub.status === 'retake') return `<span class="pill gold">${L('Trying again', 'محاولة جديدة', 'Nouvel essai')}</span>`;
  return `<span class="pill">${L('Submitted', 'تم التسليم', 'Rendu')}</span>`;
}
function showAssign(id) {
  openAssign = id; S_key = null;
  if (canTeach()) viewSub(F.doc(fb.fs, 'schools', sid(), 'answerKeys', id), d => { S_key = d.exists() ? d.data() : null; });
  render(); window.scrollTo(0, 0);
}
/* Quiz format (teacher writes in a text box):
   Q: question text
   - wrong option
   * correct option
   A: expected short answer  (instead of options)                            */
function parseQuiz(text) {
  const qs = [], key = [];
  let cur = null;
  String(text || '').split('\n').forEach(raw => {
    const line = raw.trim(); if (!line) return;
    if (/^q[:.]/i.test(line)) { cur = { q: line.slice(2).trim(), options: [] }; qs.push(cur); key.push(null); return; }
    if (!cur) return;
    if (/^[-*]\s*/.test(line)) { if (line.startsWith('*')) key[qs.length - 1] = cur.options.length; cur.options.push(line.replace(/^[-*]\s*/, '')); return; }
    if (/^a[:.]/i.test(line)) { key[qs.length - 1] = line.slice(2).trim(); return; }
    cur.q += ' ' + line;
  });
  return { questions: qs.map(q => ({ q: q.q.slice(0, 500), options: q.options.slice(0, 8).map(o => o.slice(0, 200)) })), key };
}
function quizToText(questions, key) {
  return (questions || []).map((q, i) => 'Q: ' + q.q + '\n' + (q.options && q.options.length ? q.options.map((o, j) => (key && key[i] === j ? '* ' : '- ') + o).join('\n') : 'A: ' + ((key && key[i]) || ''))).join('\n\n');
}
let editingAssign = null;
function editAssign(id, type) {
  editingAssign = id;
  const a = id === 'new' ? { type } : (S.assignments.find(x => x.id === id) || {});
  const quiz = a.type === 'quiz';
  modal(`<h2>${quiz ? L('Quiz', 'اختبار', 'Quiz') : L('Assignment', 'تكليف', 'Devoir')}</h2>
  ${formInput(t('title'), 'aTitle', a.title, 'text', 'maxlength="160"')}
  ${unitField('aUnit', a.unit)}
  ${quiz ? '' : `<div class="field"><label>${L('Activity type (fills in the instructions)', 'نوع النشاط (يملأ التعليمات)', 'Type d’activité')}</label>${idea('aInstr', 'activity', 'replace')}</div>`}
  ${formArea(L('Instructions', 'التعليمات', 'Consignes'), 'aInstr', a.instructions)}
  <div class="formgrid">${formInput(t('due'), 'aDue', a.due || '', 'date')}${formInput(L('Points', 'الدرجة', 'Points'), 'aPts', a.points ?? 10, 'number', 'min="0" max="1000"')}${formSelect(L('Type of work', 'نوع العمل', 'Type de travail'), 'aCat', G.CATS, G.catOf(a), catLabel0)}</div>
  ${quiz ? quizBuilder(a) : tailoredFields(a) + `<div class="e2edit"><label class="opt"><input type="checkbox" id="aRec" ${a.record ? 'checked' : ''}> 🎙 ${L('Students hand in a recording (recitation, reading or speaking)', 'يسلّم الطلاب تسجيلاً صوتياً (تلاوة أو قراءة أو محادثة)', 'Les élèves rendent un enregistrement')}</label><div class="field"><label for="aRecite">${L('Text to recite, for marking word by word (optional)', 'النص المطلوب تلاوته، للتقييم كلمة بكلمة (اختياري)', 'Texte à réciter, noté mot par mot (facultatif)')}</label><textarea id="aRecite" dir="auto" maxlength="4000">${esc(a.reciteText || '')}</textarea></div></div>`}
  ${assignSkillFields(a, quiz)}
  ${releaseFields(a, true)}
  ${formSelect(L('Visible to students?', 'ظاهر للطلاب؟', 'Visible aux élèves ?'), 'aPub', ['yes', 'no'], a.published === false ? 'no' : 'yes', v => v === 'yes' ? L('Published', 'منشور', 'Publié') : L('Draft', 'مسودة', 'Brouillon'))}
  <div class="row"><button onclick="saveAssign('${esc(id)}','${quiz ? 'quiz' : 'task'}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button>${id !== 'new' ? `<button class="warn" onclick="deleteAssign('${esc(id)}')">${t('del')}</button>` : ''}</div>`);
}
async function saveAssign(id, type) {
  const c = S.courses.find(x => x.id === openCourse);
  const title = val('aTitle').trim(); if (!title) return notify(t('titleReq'));
  const d = { courseId: c.id, grade: c.grade, class: c.class, type, title: title.slice(0, 160), unit: val('aUnit').trim().slice(0, 80), instructions: val('aInstr').slice(0, 8000), due: val('aDue'), dueKey: dueKeyOf(val('aDue')), points: Math.max(0, Math.min(1000, Number(val('aPts')) || 0)), category: G.CATS.includes(val('aCat')) ? val('aCat') : G.catOf({ type }), published: val('aPub') === 'yes', record: type !== 'quiz' && !!(document.getElementById('aRec') || {}).checked, reciteText: type === 'quiz' ? '' : val('aRecite').slice(0, 4000), releaseOn: val('aRel') || '', after: (document.getElementById('aAfter') ? val('aAfter') : (S.assignments.find(x => x.id === id) || {}).after) || '', skill: val('aSkill').slice(0, 80), rubric: type === 'quiz' ? [] : parseRubric(val('aRubric')), versions: type === 'quiz' ? {} : { support: val('aSupport').slice(0, 8000), extension: val('aExtend').slice(0, 8000) }, updatedBy: uid(), updatedAt: F.serverTimestamp() };
  let key = null, why = null;
  if (type === 'quiz') {
    const pq = readQuizBuilder();
    if (!pq.questions.length) return notify(L('Add at least one question.', 'أضيفي سؤالاً واحداً على الأقل.', 'Ajoutez au moins une question.'));
    if (pq.key.some(k => k === null || k === undefined || k === '')) return notify(L('Tick the right answer for every question, and fill in the answer for short questions.', 'حدّدي الإجابة الصحيحة لكل سؤال، واكتبي إجابة الأسئلة القصيرة.', 'Cochez la bonne réponse de chaque question.'));
    d.questions = pq.questions; key = pq.key; why = pq.why;
    d.shuffle = val('aShuf') === 'yes'; d.attempts = Math.max(1, Math.min(5, Number(val('aTries')) || 1)); d.timeLimit = Math.max(0, Math.min(300, Math.round(Number(val('aTime')) || 0)));
  } else d.questions = [];
  closeModal();
  await guard(async () => {
    let aid = id;
    if (id === 'new') { const ref = await F.addDoc(scol('assignments'), { ...d, createdBy: uid(), createdAt: F.serverTimestamp() }); aid = ref.id; }
    else await F.updateDoc(sdoc('assignments', id), d);
    if (key) keyCache[aid] = { answers: key, why: why || [] };
    if (key) await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', aid), { courseId: c.id, answers: key.map(k => typeof k === 'number' ? k : String(k).slice(0, 200)), why: (why || []).map(w => String(w || '').slice(0, 300)), updatedBy: uid(), updatedAt: F.serverTimestamp() });
  });
}
function deleteAssign(id) { closeModal(); ask(L('Delete this assignment? Submissions stay in the gradebook export.', 'حذف هذا التكليف؟', 'Supprimer ce devoir ?'), async () => { if (await guard(() => F.deleteDoc(sdoc('assignments', id)))) { openAssign = null; render(); } }); }
function assignView(c, editable) {
  const a = S.assignments.find(x => x.id === openAssign); if (!a) return '';
  const head = `<div class="panel"><div class="row space"><h2>${a.type === 'quiz' ? '📝' : '📄'} ${esc(a.title)}</h2>${editable ? `<button class="secondary" onclick="editAssign('${esc(a.id)}','${a.type}')">${t('edit')}</button>` : ''}</div>
    <div class="hint">${L('Due', 'التسليم', 'Pour le')} ${fmtDate(a.due)} · ${a.points || 0} ${L('pts', 'درجة', 'pts')}</div>
    ${isStudent() ? (myInstructions(a) ? `<p>${esc(myInstructions(a)).replace(/\n/g, '<br>')}</p>` : '') : versionsView(a)}${appsBlock(urlsIn(isStudent() ? myInstructions(a) : a.instructions))}</div><div style="height:14px"></div>`;
  if (isStudent()) return head + studentAnswer(a);
  if (canTeach()) return head + (a.live ? `<div class="notice">🙋 ${L('Made from the participation scores you send from live classes (Timetable › Participation). Sending scores again updates these marks.', 'مبنية على درجات المشاركة التي ترسلينها من الحصص المباشرة (الجدول › المشاركة). إرسال الدرجات مجدداً يحدّث هذه الدرجات.', 'Calculée à partir des notes de participation envoyées depuis les cours en direct.')}</div>` : '') + markingView(c, a, editable) + quizReport(a);
  return head;
}
function studentAnswer(a) {
  if (!afterDone(a)) return `<div class="panel"><div class="notice">🔒 ${L('This opens after you hand in', 'يُفتح هذا بعد أن تسلّمي', 'S’ouvre après la remise de')} <b>${esc((S.assignments.find(x => x.id === a.after) || {}).title || '')}</b>.</div></div>`;
  const sub = subFor(a.id, uid());
  if (a.live) return `<div class="panel"><div class="notice">${sub && sub.status === 'marked' ? `${L('Mark', 'الدرجة', 'Note')}: <b>${sub.score}/${a.points || 100}</b>` : L('No mark yet', 'لا توجد درجة بعد', 'Pas encore de note')}</div><p class="hint">${L('Nothing to hand in. Your teacher marks this from your live classes.', 'لا يوجد ما تسلّمه، يضع معلمك هذه الدرجة من حصصك المباشرة.', 'Rien à rendre : note donnée à partir des cours en direct.')}</p></div>`;
  const rv = rubricView(a, sub);
  const locked = sub && sub.status !== 'submitted' && sub.status !== 'retake';
  if (sub && sub.status === 'excused') return `<div class="panel"><div class="notice">${L('Your teacher excused you from this work. It does not count in your mark.', 'أعذرك معلمك من هذا العمل، ولا يُحتسب في درجتك.', 'Votre enseignant vous a excusé de ce travail. Il ne compte pas dans votre note.')}</div></div>`;
  const ans = (sub && sub.answers) || {};
  let form = '';
  if (a.type === 'quiz') {
    const gate = quizGate(a, sub, locked); if (gate !== null) return `<div class="panel">${gate}</div>`;
    form = quizForm(a, ans, locked) + quizTimer(a, sub, locked);
  }
  else form = (a.record ? (a.reciteText ? `<div class="panel" style="background:var(--rmint)">${wordsView(a, sub && sub.status === 'marked' ? sub.words : null, false)}</div>` : '') + recBox(a, locked) : '') + formArea(L('Your answer', 'إجابتك', 'Votre réponse'), 'sText', sub ? sub.text : '') + formInput(L('Link to your work (Drive, Docs, video…)', 'رابط عملك (درايف، مستند، فيديو…)', 'Lien vers votre travail'), 'sLink', sub ? sub.link : '', 'url')
    + (FILES ? `<div class="field"><label for="sFile">${L('Attach a file (photo, PDF, Word… up to 10 MB)', 'إرفاق ملف (صورة، PDF، وورد… حتى ١٠ ميجابايت)', 'Joindre un fichier (photo, PDF… 10 Mo max)')}</label>${sub && sub.file ? `<p class="hint">📎 <a href="#" onclick="openFile('${esc(sub.file.path)}');return false">${esc(sub.file.name)}</a></p>` : ''}${locked ? '' : '<input id="sFile" type="file">'}</div>` : `<div class="field"><label for="sFile">${L('Attach a file (photo, PDF, Word… up to 5 MB)', 'إرفاق ملف (صورة، PDF، وورد… حتى ٥ ميجابايت)', 'Joindre un fichier (5 Mo max)')}</label>${sub && sub.file && sub.file.dbId ? `<p class="hint">📎 <a href="#" onclick="openDbFile('${esc(sub.file.dbId)}');return false">${esc(sub.file.name)}</a></p>` : ''}${locked ? '' : '<input id="sFile" type="file">'}</div><p class="hint">${L('Bigger files, like videos: put them in Google Drive or OneDrive, share with your teacher and paste the link above.', 'لتسليم صورة أو ملف، ارفعيه على جوجل درايف أو ون درايف وشاركيه مع المعلم ثم ضعي الرابط في الأعلى.', 'Pour rendre une photo ou un fichier, partagez-le depuis Google Drive ou OneDrive et collez le lien ci-dessus.')}</p>`);
  return `<div class="panel">${sub ? `<div class="notice">${sub.status === 'marked' ? `${L('Mark', 'الدرجة', 'Note')}: <b>${sub.score}/${a.points || 0}</b>${sub.exception ? ' ✱' : ''}${sub.extraGoal === true ? ` · ⭐ ${L('Extra goal met', 'تحقّق الهدف الإضافي', 'Objectif en plus atteint')}` : ''}${sub.feedback ? ' — ' + esc(sub.feedback) : ''}` : (a.type === 'quiz' ? L('Submitted. Your mark shows here as soon as your teacher opens the class.', 'تم التسليم. ستظهر درجتك هنا بمجرد أن يفتح معلمك الفصل.', 'Rendu. Votre note s’affiche dès que l’enseignant ouvre le cours.') : L('Submitted. You can still change it until your teacher marks it.', 'تم التسليم. يمكنك التعديل حتى يصحّح المعلم.', 'Rendu. Modifiable jusqu’à la correction.'))}</div>` : ''}
  ${rv}${form}${a.type === 'quiz' && locked && sub && sub.status === 'marked' && (sub.attempt || 1) < (a.attempts || 1) ? `<p class="hint">${L('Try', 'المحاولة', 'Essai')} ${sub.attempt || 1} / ${a.attempts}</p><button onclick="retryQuiz('${esc(a.id)}')">↻ ${L('Try again', 'حاولي مرة أخرى', 'Réessayer')}</button>` : ''}${locked ? '' : `<button onclick="submitWork('${esc(a.id)}')">${sub ? L('Update submission', 'تحديث التسليم', 'Mettre à jour') : L('Submit', 'تسليم', 'Rendre')}</button>`}</div>`;
}
async function openFile(path) {
  try { window.open(await F.getDownloadURL(F.sref(fb.st, path)), '_blank', 'noopener'); }
  catch (e) { notify(L('This file could not be opened.', 'تعذّر فتح الملف.', 'Impossible d’ouvrir ce fichier.')); }
}
async function submitWork(aid, auto) {
  const a = S.assignments.find(x => x.id === aid);
  if (a && a.type === 'quiz' && !auto && a.timeLimit && quizLeft(a) <= 0) auto = true;
  const id = aid + '_' + uid(), existing = subFor(aid, uid());
  const d = { text: '', link: '', answers: {}, submittedOn: today(), submittedAt: F.serverTimestamp() };
  if (a.type === 'quiz') {
    (a.questions || []).forEach((q, i) => {
      const kind = Q.kindOf(q);
      if (kind === 'mc') { const r = document.querySelector(`input[name="q${i}"]:checked`); d.answers[i] = r ? Number(r.value) : -1; }
      else if (kind === 'short') d.answers[i] = val('q' + i).slice(0, 200);
      else { const n = kind === 'match' ? (q.left || []).length : (q.options || []).length; d.answers[i] = Array.from({ length: n }, (_, j) => { const v = val(`q${i}_${j}`); return v === '' ? '-1' : v; }).join(','); }
    });
    const st = quizStart(a.id); if (a.timeLimit && st) d.timeUsed = Math.max(1, Math.round((Date.now() - st) / 60000));
    stopQuizTimer();
  }
  else {
    d.text = val('sText').slice(0, 8000); const l = val('sLink').trim(); d.link = safeUrl(l) ? l.slice(0, 500) : '';
    const fe = FILES && document.getElementById('sFile'), f = fe && fe.files && fe.files[0];
    if (f) {
      if (f.size > 10 * 1024 * 1024) return notify(L('This file is larger than 10 MB.', 'الملف أكبر من ١٠ ميجابايت.', 'Fichier de plus de 10 Mo.'));
      const path = `schools/${sid()}/submissions/${aid}/${uid()}/${Date.now()}-${f.name.replace(/[^\w.\-]+/g, '_').slice(-80)}`;
      try { await F.uploadBytes(F.sref(fb.st, path), f, { contentType: f.type || 'application/octet-stream' }); }
      catch (e) { console.warn(e); return notify(L('The file could not be uploaded. Your school may not have file uploads switched on yet; you can paste a link instead.', 'تعذّر رفع الملف. ربما لم تُفعَّل خاصية رفع الملفات بعد؛ يمكنك وضع رابط بدلاً منه.', 'Envoi impossible. Collez un lien à la place.')); }
      d.file = { name: f.name.slice(0, 120), path, size: f.size };
    }
    if (a.record && recState.aid === aid && recState.blob) { const ext = /mp4/.test(recState.blob.type) ? 'm4a' : /ogg/.test(recState.blob.type) ? 'ogg' : 'webm'; const r = await uploadDbFile(new File([recState.blob], `recording-${today()}.${ext}`, { type: recState.blob.type || 'audio/webm' }), 'private'); if (!r) return; d.file = { name: r.name, dbId: r.id, size: r.size }; recState = { blob: null, url: '', on: false, aid: '' }; }
    const de = !FILES && document.getElementById('sFile'), df = de && de.files && de.files[0];
    if (df) { const r = await uploadDbFile(df, 'private'); if (!r) return; d.file = { name: r.name, dbId: r.id, size: r.size }; }
  }
  if (existing && existing.status === 'retake') d.status = 'submitted';
  const ok = await guard(() => existing ? F.updateDoc(sdoc('submissions', id), d)
    : F.setDoc(sdoc('submissions', id), { ...d, dueKey: a.dueKey || dueKeyOf(a.due), assignmentId: aid, courseId: a.courseId, studentId: uid(), studentName: me.name || '', grade: me.grade, class: me.class, status: 'submitted', score: null, feedback: '' }));
  if (ok) notify(auto ? L('Time is up. Your answers were handed in ✓', 'انتهى الوقت، وسُلّمت إجاباتك ✓', 'Temps écoulé. Vos réponses ont été rendues ✓') : L('Submitted ✓', 'تم التسليم ✓', 'Rendu ✓'));
}
/* ---------- quiz screens for students: question types, order, time limit, tries ---------- */
function quizForm(a, ans, locked) {
  const qs = a.questions || [], ord = a.shuffle ? Q.order(qs.length, uid() + a.id) : qs.map((_, i) => i);
  return ord.map((i, pos) => {
    const q = qs[i], kind = Q.kindOf(q), dis = locked ? 'disabled' : '';
    let body;
    if (kind === 'mc') { const oo = a.shuffle && q.options.length > 2 ? Q.order(q.options.length, uid() + a.id + i) : q.options.map((_, j) => j); body = oo.map(j => `<label class="opt"><input type="radio" name="q${i}" value="${j}" ${String(ans[i]) === String(j) ? 'checked' : ''} ${dis}> ${esc(q.options[j])}</label>`).join(''); }
    else if (kind === 'short') body = `<input id="q${i}" aria-label="${L('Your answer', 'إجابتك', 'Votre réponse')}" value="${esc(ans[i] || '')}" ${dis}>`;
    else {
      const got = String(ans[i] ?? '').split(','), rows = kind === 'match' ? (q.left || []) : q.options.map((_, j) => L('Position', 'الترتيب', 'Position') + ' ' + (j + 1));
      body = rows.map((lab, j) => `<div class="formgrid qrow"><label for="q${i}_${j}">${esc(lab)}</label><select id="q${i}_${j}" ${dis}><option value="">${L('choose…', 'اختاري…', 'choisir…')}</option>${q.options.map((o, oi) => `<option value="${oi}" ${got[j] === String(oi) ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select></div>`).join('');
    }
    return `<div class="qbox" role="group" aria-label="${L('Question', 'السؤال', 'Question')} ${pos + 1}"><strong>${pos + 1}. ${esc(q.q)}</strong>${body}</div>`;
  }).join('');
}
const QKEY = aid => 'roots-quiz-start-' + aid + '-' + (uid() || '');
const quizStart = aid => { try { return Number(localStorage.getItem(QKEY(aid))) || 0; } catch (e) { return 0; } };
const quizLeft = a => { const st = quizStart(a.id); return st ? a.timeLimit * 60000 - (Date.now() - st) : a.timeLimit * 60000; };
// With a time limit, the quiz opens only when the student presses Start; then a clock runs and hands it in at zero.
function quizGate(a, sub, locked) {
  if (!a.timeLimit || locked || quizStart(a.id)) return null;
  return `<p>${L('This quiz has a time limit of', 'لهذا الاختبار وقت محدد:', 'Ce quiz dure')} <b>${a.timeLimit} ${L('minutes', 'دقيقة', 'minutes')}</b>. ${L('The clock starts when you press Start, and your answers are handed in when time is up.', 'يبدأ الوقت عند الضغط على «ابدئي»، وتُسلَّم إجاباتك عند انتهائه.', 'Le chrono démarre quand vous appuyez sur Commencer.')}</p><button onclick="startQuiz('${esc(a.id)}')">▶ ${L('Start', 'ابدئي', 'Commencer')}</button>`;
}
function startQuiz(aid) { try { localStorage.setItem(QKEY(aid), String(Date.now())); } catch (e) {} render(); }
let quizTick = null;
function stopQuizTimer() { if (quizTick) { clearInterval(quizTick); quizTick = null; } }
function quizTimer(a, sub, locked) {
  if (!a.timeLimit || locked || !quizStart(a.id)) return '';
  stopQuizTimer();
  quizTick = setInterval(() => {
    const el = document.getElementById('qClock'), left = quizLeft(a);
    if (!el || openAssign !== a.id) { stopQuizTimer(); return; }
    if (left <= 0) { stopQuizTimer(); submitWork(a.id, true); return; }
    const m = Math.floor(left / 60000), s = Math.floor(left % 60000 / 1000); el.textContent = m + ':' + String(s).padStart(2, '0');
    if (left < 60000) el.parentElement.classList.add('warnclock');
  }, 1000);
  const left = Math.max(0, quizLeft(a));
  return `<div class="notice" role="timer" aria-live="off">⏱ ${L('Time left', 'الوقت المتبقي', 'Temps restant')}: <b id="qClock">${Math.floor(left / 60000)}:${String(Math.floor(left % 60000 / 1000)).padStart(2, '0')}</b></div>`;
}
async function retryQuiz(aid) {
  const a = S.assignments.find(x => x.id === aid), sub = subFor(aid, uid()); if (!a || !sub) return;
  try { localStorage.removeItem(QKEY(aid)); } catch (e) {}
  await guard(() => F.updateDoc(sdoc('submissions', sub.id), { status: 'retake', score: null, attempt: (sub.attempt || 1) + 1, answers: {}, submittedOn: '' }));
}
// Which questions the class found hardest, from the answers handed in.
function quizReport(a) {
  if (a.type !== 'quiz' || !S_key) return '';
  const subs = S.subs.filter(x => x.assignmentId === a.id && x.answers && x.status !== 'excused' && x.status !== 'retake');
  if (!subs.length) return '';
  const st = Q.itemStats(a.questions, subs, S_key);
  const rows = (a.questions || []).map((q, i) => ({ q, i, ...st[i] })).sort((x, y) => (x.pct ?? 101) - (y.pct ?? 101));
  const bar = p => `<span class="bar" role="img" aria-label="${p}%"><i style="width:${p}%;background:${p < 50 ? 'var(--rcoral)' : p < 75 ? '#d9a400' : 'var(--rgreen)'}"></i></span>`;
  return `<div style="height:14px"></div><div class="panel"><h2>${L('Question report', 'تقرير الأسئلة', 'Rapport par question')}</h2><p class="hint">${L('Hardest first. A question most students missed may need reteaching, or its wording or answer may need checking.', 'الأصعب أولاً. السؤال الذي أخطأ فيه معظم الطلاب قد يحتاج إلى إعادة شرح، أو مراجعة صياغته أو إجابته.', 'Les plus difficiles d’abord.')}</p>
  <div class="scroll"><table><thead><tr><th>#</th><th>${L('Question', 'السؤال', 'Question')}</th><th>${L('Right', 'صحيح', 'Juste')}</th></tr></thead><tbody>${rows.map(r => `<tr><td>${r.i + 1}</td><td>${esc(String(r.q.q).slice(0, 120))}</td><td>${r.pct === null ? '—' : `${bar(r.pct)} <b>${r.pct}%</b> <span class="hint">(${r.n})</span>`}</td></tr>`).join('')}</tbody></table></div></div>`;
}
function autoScore(a, sub, key) { return Q.score(a.questions, sub.answers, key, a.points); }
// Marking feedback: the teacher's own words, then the explanation for each question the student got wrong.
function autoFeedback(a, sub, key) {
  const why = Q.whyText(a.questions, sub.answers, key, L('Q', 'س', 'Q'));
  const own = String(sub.feedback || '').split(' ⟡ ')[0];
  return why ? (own ? own + ' ⟡ ' : '') + why : own;
}
// What each student picked, question by question, with ✓ or ✗ against the answer key.
function quizAnswers(a, sub, key) {
  const qs = a.questions || []; if (!qs.length) return '';
  const k = key && key.answers ? key.answers : null;
  const rows = qs.map((q, i) => {
    const g = sub.answers ? sub.answers[i] : undefined, kind = Q.kindOf(q);
    const seq = v => String(v ?? '').split(',').filter(x => x !== '').map(x => q.options[Number(x)] ?? '?');
    const show = v => kind === 'mc' ? (Number(v) >= 0 && q.options[Number(v)] !== undefined ? q.options[Number(v)] : '—') : kind === 'short' ? (String(v || '').trim() || '—')
      : kind === 'match' ? (q.left || []).map((l, j) => l + ' → ' + (seq(v)[j] || '—')).join('; ') : (seq(v).join(' → ') || '—');
    const cr = k ? Q.credit(q, g, k[i]) : null, right = cr === null ? null : cr === 1;
    const want = k && !right ? ` <span class="muted">(${L('answer', 'الإجابة', 'réponse')}: ${esc(kind === 'short' ? String(k[i] ?? '').split('|')[0] : show(k[i]))})</span>` : '';
    return `<div class="qans">${right === null ? '' : right ? '✅' : cr > 0 ? '◐' : '❌'} ${i + 1}. ${esc(String(show(g)).slice(0, 160))}${want}</div>`;
  }).join('');
  return `<details class="qanswers"><summary>${L('See answers', 'عرض الإجابات', 'Voir les réponses')}</summary>${rows}</details>`;
}
function markingView(c, a, editable) {
  const roster = rosterFor(c.grade, c.class), gs = G.schoolGrading(school);
  const vName = v => v === 'support' ? L('Support', 'دعم', 'Soutien') : L('Extension', 'إثراء', 'Approfondissement');
  const rows = roster.map(s => {
    const sub = subFor(a.id, s.id), sidE = esc(s.id), excused = sub && sub.status === 'excused';
    const suggested = a.type === 'quiz' && sub && !excused ? autoScore(a, sub, S_key || keyCache[a.id]) : null;
    const ver = versionFor(a, S.assignments.filter(x => x.courseId === a.courseId), S.subs.filter(x => x.studentId === s.id));
    const note = S.exNotes.find(x => x.id === a.id + '_' + s.id), ex = !!(sub && sub.exception);
    const handed = sub && !excused && (sub.submittedOn || sub.text || sub.link || sub.file || sub.answers);
    const when = excused ? `<span class="pill">${L('Excused', 'معذور', 'Excusé')}</span>`
      : handed ? `${fmtDate(sub.submittedOn)}${isLate(a, sub) ? ` <span class="pill red">${L('late', 'متأخر', 'retard')}</span>` : ''}`
      : sub ? `<span class="pill">${L('Marked by teacher', 'رصدها المعلم', 'Noté par l’enseignant')}</span>`
      : isLate(a) ? `<span class="pill red">${L('Missing', 'لم يُسلَّم', 'Manquant')}</span>` : `<span class="pill gold">${L('not yet', 'لم يسلّم', 'pas encore')}</span>`;
    const work = sub && handed ? (a.type === 'quiz' ? `${sub.status === 'marked' ? '✓ ' + L('Marked', 'صُحّح', 'Corrigé') : L('Auto', 'تلقائي', 'Auto') + `: <b>${suggested ?? '—'}</b>`}${quizAnswers(a, sub, S_key || keyCache[a.id])}` : `${esc(String(sub.text || '').slice(0, 200))}${sub.link ? `<br><a href="${esc(safeUrl(sub.link))}" target="_blank" rel="noopener">${L('Open link', 'فتح الرابط', 'Ouvrir')}</a>` : ''}${sub.file ? `<br>📎 <a href="#" onclick="openFile('${esc(sub.file.path)}');return false">${esc(sub.file.name)}</a>` : ''}`) : '';
    let mark;
    if (excused) mark = '—';
    else if (!editable) mark = sub && sub.score != null ? `${sub.score}${ex ? ' ✱' : ''}` : '—';
    else mark = `${(a.rubric || []).length ? rubricPicker(a, s.id, sub) : ''}<input id="sc_${sidE}" type="number" min="0" step="0.5" max="${G.maxMark(a, ex, school)}" style="width:80px" value="${sub ? (sub.score ?? (suggested ?? '')) : ''}" aria-label="${esc(L('Mark for', 'درجة', 'Note de') + ' ' + s.name)}"> <span class="hint">/${a.points || 0}</span>
      ${gs.extraCap > 0 ? `<label class="opt exbox"><input type="checkbox" id="ex_${sidE}" ${ex ? 'checked' : ''} onchange="exToggle('${sidE}',${Number(a.points) || 0},${G.maxMark(a, true, school)})"> ✱ ${L('Exception', 'استثناء', 'Exception')}</label>
      <input id="exr_${sidE}" maxlength="300" style="${ex ? '' : 'display:none'}" value="${esc(note ? note.reason : '')}" placeholder="${esc(L('Reason (staff only)', 'السبب (للطاقم فقط)', 'Raison (personnel seulement)'))}" aria-label="${esc(L('Reason for the exception', 'سبب الاستثناء', 'Raison de l’exception'))}">` : ''}
      ${ver !== 'core' ? `<label class="opt">${L('Extra goal of the', 'الهدف الإضافي لنسخة', 'Objectif en plus, version')} ${vName(ver)} ${drawSelect('xg_' + sidE, ['', 'met', 'notyet'], sub && sub.extraGoal === true ? 'met' : sub && sub.extraGoal === false ? 'notyet' : '', v => v === 'met' ? L('Met', 'تحقّق', 'Atteint') : v === 'notyet' ? L('Not yet', 'ليس بعد', 'Pas encore') : '—')}</label>` : ''}`;
    const fbk = editable && !excused ? `<input id="fb_${sidE}" value="${esc(sub ? sub.feedback || '' : '')}" placeholder="${L('Feedback', 'ملاحظات', 'Commentaire')}">` : (sub && sub.feedback ? esc(sub.feedback) : '');
    const acts = !editable ? '' : excused ? `<button class="tablebtn secondary" onclick="excuseOne('${esc(a.id)}','${sidE}',false)">${L('Undo excuse', 'إلغاء العذر', 'Annuler l’excuse')}</button>`
      : `<button class="tablebtn" onclick="markOne('${esc(a.id)}','${sidE}')">${sub && sub.status === 'marked' ? '✓ ' : ''}${t('save')}</button>${!sub ? ` <button class="tablebtn secondary" onclick="excuseOne('${esc(a.id)}','${sidE}',true)">${L('Excuse', 'إعذار', 'Excuser')}</button>` : ''}`;
    return `<tr><td><strong>${esc(s.name)}</strong>${ver !== 'core' ? `<div><span class="pill v-${ver}">${vName(ver)}</span></div>` : ''}</td><td>${when}</td><td>${work}</td><td>${mark}</td><td>${fbk}</td><td>${acts}${editable && a.record && !excused ? ` <button class="tablebtn secondary" onclick="openWordMarking('${esc(a.id)}','${sidE}')">🎙 ${a.reciteText ? L('Mark words', 'تقييم الكلمات', 'Noter les mots') : L('Listen', 'استماع', 'Écouter')}</button>` : ''}</td></tr>`;
  }).join('');
  return `<div class="panel"><div class="row space"><h2>${L('Submissions', 'التسليمات', 'Rendus')} (${S.subs.filter(x => x.assignmentId === a.id && x.status !== 'excused' && (x.submittedOn || x.text || x.link || x.answers)).length}/${roster.length})</h2>
  ${editable && a.type === 'quiz' ? `<span class="hint">${L('Quizzes mark themselves when you open this class. You can change any mark and press Save.', 'تُصحَّح الاختبارات تلقائياً عند فتحك لهذا الفصل. يمكنك تغيير أي درجة ثم الضغط على حفظ.', 'Les quiz se corrigent seuls quand vous ouvrez ce cours. Modifiez une note puis Enregistrez.')}</span>` : ''}</div>
  ${editable ? `<p class="hint">${L('Every version is marked on the same main rubric and out of the same total. You can give a mark without a hand-in, for example for participation or a paper exam. Excuse a student to leave this work out of their percentage.', 'تُقيَّم كل النسخ بسلّم التقدير الأساسي نفسه ومن الدرجة نفسها. يمكنك رصد درجة دون تسليم، مثل المشاركة أو امتحان ورقي. أعذري الطالب لاستبعاد هذا العمل من نسبته.', 'Toutes les versions sont notées sur la même grille et le même total. Vous pouvez noter sans rendu (participation, examen papier). Excusez un élève pour retirer ce travail de son pourcentage.')}</p>` : ''}
  <div class="scroll"><table><thead><tr><th>${t('name')}</th><th>${L('Submitted', 'التسليم', 'Rendu')}</th><th>${L('Work', 'العمل', 'Travail')}</th><th>${L('Mark', 'الدرجة', 'Note')}</th><th>${L('Feedback', 'ملاحظات', 'Commentaire')}</th><th></th></tr></thead><tbody>${rows || `<tr><td colspan="6" class="empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون في هذا الفصل بعد', 'Aucun élève approuvé dans cette classe')}</td></tr>`}</tbody></table></div></div>`;
}
function exToggle(sidu, pts, maxEx) {
  const on = (document.getElementById('ex_' + sidu) || {}).checked, r = document.getElementById('exr_' + sidu), sc = document.getElementById('sc_' + sidu);
  if (r) { r.style.display = on ? '' : 'none'; if (on) r.focus(); }
  if (sc) sc.max = on ? maxEx : pts;
}
async function markOne(aid, studentId) {
  const a = S.assignments.find(x => x.id === aid); if (!a) return;
  const raw = val('sc_' + studentId).trim();
  if (raw === '') return notify(L('Type a mark first.', 'اكتبي الدرجة أولاً.', 'Saisissez d’abord une note.'));
  const exBox = document.getElementById('ex_' + studentId), ex = !!(exBox && exBox.checked), reason = val('exr_' + studentId).trim().slice(0, 300);
  if (ex && !reason) return notify(L('Write the reason for the exception. Only staff can read it.', 'اكتبي سبب الاستثناء. لا يراه إلا الطاقم.', 'Écrivez la raison de l’exception (personnel seulement).'));
  const top = G.maxMark(a, ex, school), want = Number(raw) || 0, score = Math.max(0, Math.min(top, Math.round(want * 10) / 10));
  if (want > top) notify(L('The mark was lowered to the most allowed', 'خُفِّضت الدرجة إلى الحد الأقصى المسموح', 'Note ramenée au maximum permis') + `: ${top}`);
  const d = { score, feedback: val('fb_' + studentId).slice(0, 1000), status: 'marked', markedBy: uid(), markedAt: F.serverTimestamp(), exception: ex };
  const xg = val('xg_' + studentId); if (xg === 'met' || xg === 'notyet') d.extraGoal = xg === 'met';
  if ((a.rubric || []).length && document.getElementById(`rb_${studentId}_0`)) d.rubric = Object.fromEntries(a.rubric.map((r, i) => [i, Number(val(`rb_${studentId}_${i}`)) || 0]).filter(([, v]) => v >= 1 && v <= 4));
  const id = aid + '_' + studentId, sub = subFor(aid, studentId), st = rosterFor(a.grade, a.class).find(x => x.id === studentId) || {};
  await guard(async () => {
    if (sub) await F.updateDoc(sdoc('submissions', id), d);
    else await F.setDoc(sdoc('submissions', id), { ...d, assignmentId: aid, courseId: a.courseId, studentId, studentName: st.name || '', grade: a.grade, class: a.class, dueKey: a.dueKey || dueKeyOf(a.due), text: '', link: '' });
    const note = S.exNotes.find(x => x.id === id);
    if (ex) await F.setDoc(sdoc('exceptionNotes', id), { courseId: a.courseId, assignmentId: aid, studentId, reason, by: uid(), byName: me.name || '', at: F.serverTimestamp() });
    else if (note) await F.deleteDoc(sdoc('exceptionNotes', id));
    // a changed mark is logged (first marks are not, to keep the log readable)
    if (sub && sub.status === 'marked' && Number(sub.score) !== score) logAct('mark changed', `${st.name || studentId} · ${a.title}: ${sub.score} → ${score}/${a.points || 0}${ex ? ' (exception)' : ''}`);
  });
}
async function excuseOne(aid, studentId, on) {
  const a = S.assignments.find(x => x.id === aid); if (!a) return;
  const id = aid + '_' + studentId, st = rosterFor(a.grade, a.class).find(x => x.id === studentId) || {};
  if (on) await guard(() => F.setDoc(sdoc('submissions', id), { assignmentId: aid, courseId: a.courseId, studentId, studentName: st.name || '', grade: a.grade, class: a.class, dueKey: a.dueKey || dueKeyOf(a.due), text: '', link: '', status: 'excused', score: null, feedback: '', markedBy: uid(), markedAt: F.serverTimestamp() }));
  else await guard(() => F.deleteDoc(sdoc('submissions', id)));
}
// Quizzes mark themselves: whenever a teacher or admin who runs the course has its submissions on screen,
// their app marks every new quiz hand-in from the answer key (students never see the key). Teachers can still change a mark.
const keyCache = {}, autoMarking = new Set();
async function quizKey(aid) {
  if (openAssign === aid && S_key) return S_key;
  if (keyCache[aid] !== undefined) return keyCache[aid];
  try { const d = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', aid)); keyCache[aid] = d.exists() ? d.data() : null; } catch (e) { return null; }
  return keyCache[aid];
}
async function autoMarkQuizzes() {
  if (authState !== 'ready' || !canTeach()) return;
  const todo = S.subs.filter(x => x.status === 'submitted' && !autoMarking.has(x.id));
  for (const sub of todo) {
    const a = S.assignments.find(y => y.id === sub.assignmentId && y.type === 'quiz'); if (!a) continue;
    const c = S.courses.find(y => y.id === a.courseId); if (!c || !canEditCourse(c)) continue;
    autoMarking.add(sub.id);
    const key = await quizKey(a.id); if (!key) { autoMarking.delete(sub.id); continue; }
    try { await F.updateDoc(sdoc('submissions', sub.id), { score: autoScore(a, sub, key), feedback: autoFeedback(a, sub, key).slice(0, 1000), status: 'marked', markedBy: uid(), markedAt: F.serverTimestamp() }); }
    catch (e) { console.warn('auto-mark', e); }
  }
}
async function markAllQuiz(aid) {
  const a = S.assignments.find(x => x.id === aid);
  if (!S_key) return notify(L('Answer key not loaded yet — try again in a moment.', 'لم يتم تحميل مفتاح الإجابة بعد.', 'Corrigé pas encore chargé.'));
  const subs = S.subs.filter(x => x.assignmentId === aid && x.status !== 'marked');
  for (const sub of subs) await guard(() => F.updateDoc(sdoc('submissions', sub.id), { score: autoScore(a, sub, S_key), feedback: autoFeedback(a, sub, S_key).slice(0, 1000), status: 'marked', markedBy: uid(), markedAt: F.serverTimestamp() }));
  notify(`${subs.length} ${L('marked', 'تم تصحيحها', 'corrigés')}`);
}

/* ---------- gradebook ---------- */
function gradebookPage() {
  const courses = myCourses().filter(c => canEditCourse(c));
  if (!gbCourse || !courses.find(c => c.id === gbCourse)) gbCourse = courses[0] ? courses[0].id : '';
  const c = courses.find(x => x.id === gbCourse);
  const pick = formSelect(navLabel('courses'), 'gbPick', courses.map(x => x.id), gbCourse, id => { const x = courses.find(y => y.id === id); return x ? `${x.title} — ${x.grade} ${x.class}` : id; }, 'onchange="setGb(this.value)"');
  if (!c) return viewTitle(navLabel('gradebook'), '') + `<div class="panel empty">${L('Create a course first.', 'أنشئي مقرراً أولاً.', 'Créez d’abord un cours.')}</div>`;
  const as = S.assignments.filter(a => a.courseId === c.id).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  const roster = rosterFor(c.grade, c.class);
  const w = G.weightsFor(c, school), asOf = today();
  const rows = roster.map(s => {
    const mine = S.subs.filter(x => x.studentId === s.id), r = G.courseResult(as, mine, { asOf, weights: w });
    const cells = as.map(a => { const sub = mine.find(x => x.assignmentId === a.id), st = G.itemState(a, sub, asOf);
      const v = st.k === 'excused' ? `<span class="hint">${L('EX', 'معذور', 'EX')}</span>` : st.k === 'marked' ? `${sub.score}${sub.exception ? '<span title="' + esc(L('Exception: extra marks allowed', 'استثناء: درجات إضافية مسموحة', 'Exception : points en plus')) + '"> ✱</span>' : ''}${sub.extraGoal === true ? ' ⭐' : ''}` : st.k === 'waiting' ? '✎' : st.k === 'missing' ? (a.published === false ? '·' : '<span class="miss">✗</span>') : '·';
      return `<td>${v}</td>`; }).join('');
    const tip = w ? G.CATS.filter(k => r.cats[k].pct !== null).map(k => `${catLabel0(k)} ${Math.round(r.cats[k].pct)}%`).join(' · ') : '';
    const cert = courseComplete(c, as, mine) ? ` <button class="tablebtn secondary no-print" title="${esc(L('Print certificate', 'طباعة الشهادة', 'Imprimer le certificat'))}" onclick="printCertificate('${esc(c.id)}','${esc(s.id)}')">🎓</button>` : '';
    return `<tr><td><strong>${esc(s.name)}</strong>${cert}</td>${cells}<td title="${esc(tip)}"><b>${r.pct === null ? '—' : r.pct + '%'}</b></td></tr>`;
  }).join('');
  const notes = S.exNotes.filter(n => as.find(a => a.id === n.assignmentId));
  const exPanel = notes.length ? `<div class="panel" style="margin-top:12px"><h3>✱ ${L('Exceptions in this course', 'الاستثناءات في هذا المقرر', 'Exceptions dans ce cours')}</h3><p class="hint">${L('Only staff see this list and the reasons.', 'يرى الطاقم فقط هذه القائمة والأسباب.', 'Seul le personnel voit cette liste et les raisons.')}</p><div class="scroll"><table><tbody>${notes.map(n => { const a = as.find(x => x.id === n.assignmentId) || {}, st = roster.find(x => x.id === n.studentId) || {}, sub = subFor(n.assignmentId, n.studentId);
      return `<tr><td>${esc(st.name || '—')}</td><td>${esc(a.title || '')}</td><td>${sub && sub.score != null ? sub.score : '—'}/${a.points || 0}</td><td>${esc(n.reason || '')}</td><td class="hint">${esc(n.byName || '')}</td></tr>`; }).join('')}</tbody></table></div></div>` : '';
  return viewTitle(navLabel('gradebook'), `${esc(c.title)} · ${esc(c.grade)} ${esc(c.class)}`, `<div class="row no-print"><button onclick="openReportCards('${esc(c.grade)}','${esc(c.class)}')">🎓 ${L('Report cards', 'الشهادات', 'Bulletins')}</button><button class="secondary" onclick="exportGradebook()">${t('export')}</button></div>`)
    + `<div class="panel no-print">${pick}<div class="row" style="margin-top:8px"><button class="${gbView === 'marks' ? '' : 'secondary'}" onclick="setGbView('marks')">${L('Marks', 'الدرجات', 'Notes')}</button><button class="${gbView === 'skills' ? '' : 'secondary'}" onclick="setGbView('skills')">🌱 ${L('Skills', 'المهارات', 'Compétences')}</button></div>${histNote()}</div><div style="height:12px"></div>` + (gbView === 'skills' ? gradebookSkills(c) : `
  <div class="panel scroll"><table class="grid"><thead><tr><th>${t('name')}</th>${as.map(a => `<th title="${esc(a.title)}"${a.published === false ? ' style="opacity:.55"' : ''}>${esc(a.title.slice(0, 18))}<br><span class="hint">/${a.points || 0} · ${esc(catLabel0(G.catOf(a)))}${a.published === false ? ' · ' + L('draft', 'مسودة', 'brouillon') : ''}</span></th>`).join('')}<th>%</th></tr></thead><tbody>${rows || `<tr><td colspan="${as.length + 2}" class="empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</td></tr>`}</tbody></table>
  <p class="hint">✎ ${L('handed in, not marked (does not count yet)', 'مُسلَّم ولم يُصحَّح (لا يُحتسب بعد)', 'rendu, non corrigé (ne compte pas encore)')} · ✗ ${L('missing after the due date (counts as 0)', 'لم يُسلَّم بعد الموعد (يُحتسب صفراً)', 'manquant après la date (compte 0)')} · ${L('EX', 'معذور', 'EX')} ${L('excused (does not count)', 'معذور (لا يُحتسب)', 'excusé (ne compte pas)')} · ✱ ${L('exception', 'استثناء', 'exception')} · ⭐ ${L('extra goal met (not in the mark)', 'تحقّق الهدف الإضافي (ليس في الدرجة)', 'objectif en plus atteint (hors note)')} · · ${L('not due yet', 'لم يحن الموعد', 'pas encore dû')}</p>
  <p class="hint">${w ? L('Percentages', 'النسب', 'Pourcentages') + ': ' + esc(weightLine(w)) + ' · ' + L('hover a percentage to see each type', 'مرّري على النسبة لرؤية كل نوع', 'survolez un pourcentage pour le détail') : L('Every mark counts by its points.', 'كل درجة تُحتسب بنقاطها.', 'Chaque note compte selon ses points.')}</p></div>${exPanel}`);
}
function setGb(v) { gbCourse = v; render(); }
function exportGradebook() {
  const c = S.courses.find(x => x.id === gbCourse); if (!c) return;
  const as = S.assignments.filter(a => a.courseId === c.id);
  const w = G.weightsFor(c, school), asOf = today();
  const lines = [['Student', ...as.map(a => `${a.title} (/${a.points || 0}, ${catLabel0(G.catOf(a))})`), 'Course %'].map(csv).join(',')];
  rosterFor(c.grade, c.class).forEach(s => { const mine = S.subs.filter(x => x.studentId === s.id), r = G.courseResult(as, mine, { asOf, weights: w });
    lines.push([s.name, ...as.map(a => { const sub = mine.find(x => x.assignmentId === a.id), st = G.itemState(a, sub, asOf); return st.k === 'excused' ? 'EX' : st.k === 'marked' ? sub.score + (sub.exception ? '*' : '') : st.k === 'missing' && a.published !== false ? 'missing' : ''; }), r.pct === null ? '' : r.pct].map(csv).join(',')); });
  if (w) lines.push(csv('Percentages: ' + weightLine(w)));
  lines.push(csv('* exception: extra marks allowed by the school rule. EX: excused, not counted. Missing work counts as 0.'));
  download(`gradebook-${c.title}-${today()}.csv`, lines.join('\r\n'), 'text/csv');
}

/* ---------- attendance ---------- */
function attendancePage() {
  const courses = myCourses();
  if (!attCourse || !courses.find(c => c.id === attCourse)) attCourse = courses[0] ? courses[0].id : '';
  if (!attDate) attDate = today();
  const c = courses.find(x => x.id === attCourse);
  if (!c) return viewTitle(navLabel('attendance'), '') + `<div class="panel empty">${L('Create a course first.', 'أنشئي مقرراً أولاً.', 'Créez d’abord un cours.')}</div>`;
  ensureAttSub();
  const roster = rosterFor(c.grade, c.class);
  const statusOf = s => (S_att.find(x => x.studentId === s.id) || {}).status || 'present';
  const lbl = v => ({ present: L('Present', 'حاضر', 'Présent'), absent: L('Absent', 'غائب', 'Absent'), late: L('Late', 'متأخر', 'En retard'), excused: L('Excused', 'بعذر', 'Excusé') }[v]);
  return viewTitle(navLabel('attendance'), `${esc(c.title)} · ${esc(c.grade)} ${esc(c.class)}`)
    + `<div class="panel"><div class="formgrid">${formSelect(navLabel('courses'), 'atPick', courses.map(x => x.id), attCourse, id => { const x = courses.find(y => y.id === id); return x ? `${x.title} — ${x.grade} ${x.class}` : id; }, 'onchange="setAtt(this.value, null)"')}
    ${formInput(t('date'), 'atDate', attDate, 'date', 'onchange="setAtt(null, this.value)"')}</div>
    ${S_att.length ? `<p class="hint">✓ ${L('Saved for this date', 'محفوظ لهذا اليوم', 'Enregistré pour cette date')}</p>` : ''}
    <div class="scroll"><table><tbody>${roster.map(s => `<tr><td><strong>${esc(s.name)}</strong></td><td>${drawSelect('at_' + s.id, ['present', 'absent', 'late', 'excused'], statusOf(s), lbl)}</td></tr>`).join('') || `<tr><td class="empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</td></tr>`}</tbody></table></div>
    ${roster.length ? `<button onclick="saveAttendance()">${t('save')}</button>` : ''}</div>` + classRollPanel(c);
}
let attKey = '';
function ensureAttSub() {
  const k = attCourse + '|' + attDate; if (k === attKey) return;
  attKey = k; stopView();
  viewSub(F.query(scol('attendance'), F.where('courseId', '==', attCourse), F.where('date', '==', attDate)), s => { S_att = list(s); });
}
function setAtt(c, d) { if (c) attCourse = c; if (d) attDate = d; render(); }
async function saveAttendance() {
  const c = S.courses.find(x => x.id === attCourse);
  const ok = await guard(async () => {
    for (const s of rosterFor(c.grade, c.class)) {
      await F.setDoc(sdoc('attendance', `${c.id}_${attDate}_${s.id}`), { courseId: c.id, date: attDate, studentId: s.id, studentName: s.name || '', grade: c.grade, class: c.class, status: val('at_' + s.id) || 'present', markedBy: uid(), updatedAt: F.serverTimestamp() });
    }
  });
  if (ok) notify(t('saved'));
}

/* ---------- announcements ---------- */
function newsPage() {
  const canPost = isAdmin() || isTeacher() || isRep();
  const myClasses = isParent() ? [[me.grade, me.class], ...Object.values(S.kids).map(k => [k.grade, k.class])] : [[me.grade, me.class]];
  const relevant = n => n.audience === 'school' || canTeach() || myClasses.some(([g, c]) => n.grade === g && n.class === c);
  const items = S.news.filter(relevant).sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
  return viewTitle(navLabel('news'), esc(school ? school.name : ''), canPost ? `<button onclick="editNews()">+ ${L('New announcement', 'إعلان جديد', 'Nouvelle annonce')}</button>` : '')
    + items.map(n => `<div class="panel" style="margin-bottom:12px"><div class="row space"><h3>${esc(n.title)}</h3><span class="pill">${n.audience === 'school' ? L('Whole school', 'المدرسة كلها', "Toute l'école") : esc(n.grade + ' · ' + n.class)}</span></div>
      <div class="hint">${esc(n.date)} · ${esc(n.authorName || '')} · ${trLink(n.title + '\n\n' + (n.body || ''))}</div><p>${esc(n.body || '').replace(/\n/g, '<br>')}</p>
      ${(isAdmin() || n.authorId === uid()) ? `<button class="tablebtn warn" onclick="deleteNews('${esc(n.id)}')">${t('del')}</button>` : ''}</div>`).join('')
    + (items.length ? '' : `<div class="panel empty">${L('No announcements yet', 'لا توجد إعلانات بعد', 'Aucune annonce')}</div>`);
}
function editNews() {
  const schoolWide = isAdmin();
  const opts = schoolWide ? ['school', 'class'] : ['class'];
  modal(`<h2>${L('New announcement', 'إعلان جديد', 'Nouvelle annonce')}</h2>${formInput(t('title'), 'nTitle', '', 'text', 'maxlength="160"')}${formArea(L('Message', 'الرسالة', 'Message'), 'nBody', '')}
  ${formSelect(L('Who sees it', 'لمن', 'Destinataires'), 'nAud', opts, opts[0], v => v === 'school' ? L('Whole school', 'المدرسة كلها', "Toute l'école") : L('One class', 'فصل واحد', 'Une classe'))}
  ${isRep() ? '' : `<div class="formgrid">${formSelect(t('grade'), 'nGrade', GR(), grade === 'All' ? GR()[0] : grade)}${formSelect(t('class'), 'nClass', CL(), cls === 'All' ? CL()[0] : cls)}</div>`}
  <div class="row"><button onclick="saveNews()">${L('Post', 'نشر', 'Publier')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveNews() {
  const title = val('nTitle').trim(); if (!title) return notify(t('titleReq'));
  const aud = val('nAud') || 'class';
  const d = { title: title.slice(0, 160), body: val('nBody').slice(0, 4000), audience: aud, grade: isRep() ? me.grade : (aud === 'school' ? '' : val('nGrade')), class: isRep() ? me.class : (aud === 'school' ? '' : val('nClass')), date: today(), authorId: uid(), authorName: me.name || '', createdAt: F.serverTimestamp() };
  closeModal();
  await guard(() => F.addDoc(scol('news'), d));
}
function deleteNews(id) { ask(L('Delete this announcement?', 'حذف هذا الإعلان؟', 'Supprimer cette annonce ?'), () => guard(() => F.deleteDoc(sdoc('news', id)))); }

/* ---------- calendar ---------- */
function calendarItems() {
  let as = [], cs = [];
  if (isParent()) { Object.keys(S.kids).forEach(k => { as = as.concat((S.kidAssign[k] || []).map(a => ({ ...a, who: S.kids[k].name }))); cs = cs.concat(S.kidCourses[k] || []); }); }
  else { as = isTeacher() ? S.assignments : S.assignments; cs = S.courses; }
  const from = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  return as.filter(a => a.due && a.due >= from && (canTeach() || a.published !== false)).map(a => ({ ...a, course: (cs.find(c => c.id === a.courseId) || {}).title || '' })).sort((a, b) => String(a.due).localeCompare(String(b.due)));
}
/* Month calendar: days in a grid, classes and due work on each day; teachers tap a day to schedule a class. */
let calMonth = '', calSel = '';
function calShift(n) { const [y, m] = (calMonth || localToday().slice(0, 7)).split('-').map(Number); const d = new Date(y, m - 1 + n, 1); calMonth = ymd(d).slice(0, 7); render(); }
function calToday() { calMonth = localToday().slice(0, 7); calSel = localToday(); render(); }
function calPick(d) { calSel = d; render(); const el = document.getElementById('calDay'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
function calendarPage() {
  if (!calMonth) calMonth = localToday().slice(0, 7);
  const now = localToday(); if (!calSel || calSel.slice(0, 7) !== calMonth) calSel = calMonth === now.slice(0, 7) ? now : calMonth + '-01';
  const items = calendarItems(), [y, m] = calMonth.split('-').map(Number);
  const first = new Date(y, m - 1, 1), startDay = lang === 'ar' ? 6 : 0, lead = (first.getDay() - startDay + 7) % 7;
  const daysIn = new Date(y, m, 0).getDate(), cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= daysIn; d++) cells.push(ymd(new Date(y, m - 1, d)));
  while (cells.length % 7) cells.push(null);
  const courseOf = id => (S.courses || []).find(c => c.id === id) || Object.values(S.kidCourses || {}).flat().find(c => c.id === id) || { id };
  const chips = d => {
    const cl = slotsOn(d).map(x => ({ k: 'class', tm: fmtTime(x.start), t: ttTitle(x), col: courseColor(courseOf(x.courseId)) }));
    const du = items.filter(a => a.due === d).map(a => ({ k: 'due', t: `${a.type === 'quiz' ? '📝' : '📄'} ${a.title}`, col: courseColor(courseOf(a.courseId)) }));
    return cl.concat(du);
  };
  const head = DAY_KEYS.map(i => dayName((i + startDay) % 7, 'short'));
  const monthName = first.toLocaleDateString(lang, { month: 'long', year: 'numeric' });
  const grid = `<div class="calgrid">${head.map(h => `<div class="calhead">${esc(h)}</div>`).join('')}${cells.map(d => {
    if (!d) return '<div class="calcell empty"></div>';
    const cs = chips(d), more = cs.length - 3;
    return `<div role="button" tabindex="0" class="calcell ${d === now ? 'today' : ''} ${d === calSel ? 'sel' : ''}" onclick="calPick('${d}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();calPick('${d}')}" aria-label="${esc(new Date(d + 'T12:00:00').toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }))}"><span class="calnum">${Number(d.slice(8))}</span>${cs.slice(0, 3).map(c => `<span class="calchip ${c.k}" style="--cc:${c.col}">${c.tm ? `<b>${esc(c.tm)}</b>` : ''}<span class="ct" dir="auto">${esc(c.t)}</span></span>`).join('')}${more > 0 ? `<span class="calmore">+${more}</span>` : ''}</div>`;
  }).join('')}</div>`;
  const dayList = (() => {
    const cl = slotsOn(calSel), du = items.filter(a => a.due === calSel);
    const nice = new Date(calSel + 'T12:00:00').toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' });
    return `<div class="panel" id="calDay"><div class="row space"><h3>${calSel === now ? L('Today', 'اليوم', 'Aujourd’hui') + ' · ' : ''}${esc(nice)}</h3>${canTeach() ? `<button onclick="scheduleClass(null,'${calSel}')">＋ ${L('Schedule a class on this day', 'جدولة حصة في هذا اليوم', 'Planifier un cours ce jour')}</button>` : ''}</div>
      ${cl.map(x => { const c = courseOf(x.courseId); return `<div class="item calitem" style="--cc:${courseColor(c)}"><div class="row space"><div><b>${x.mode === 'room' ? '🏫' : '🎥'} ${fmtTime(x.start)} · ${esc(ttTitle(x))}</b><div class="hint">${esc(c.title || '')}${c.grade ? ` · ${esc(c.grade)} ${esc(c.class)}` : ''} · ${x.repeat === 'once' ? L('one time', 'مرة واحدة', 'une fois') : L('every', 'كل', 'chaque') + ' ' + (x.days || []).map(i => dayName(i, 'short')).join(', ')}</div></div><div class="row">${joinButton(x, calSel)}${canTeach() && (x.teacherId === uid() || isAdmin() || canEditCourse(c)) ? `<button class="secondary tablebtn" onclick="scheduleClass('${esc(x.id)}')">${L('Edit', 'تعديل', 'Modifier')}</button>` : ''}</div></div></div>`; }).join('')}
      ${du.map(a => `<div class="item calitem" style="--cc:${courseColor(courseOf(a.courseId))}"><b>${a.type === 'quiz' ? '📝' : '📄'} ${esc(a.title)}</b><div class="hint">${esc(a.course || '')}${a.who ? ' · ' + esc(a.who) : ''} · ${L('due', 'موعد التسليم', 'à rendre')}</div></div>`).join('')}
      ${!cl.length && !du.length ? `<p class="hint">${L('Nothing on this day.', 'لا شيء في هذا اليوم.', 'Rien ce jour-là.')}${canTeach() ? ' ' + L('Tap the button to add a class. You can make it repeat on the days you choose.', 'اضغطي الزر لإضافة حصة، ويمكن تكرارها في الأيام التي تختارينها.', 'Ajoutez un cours répété les jours choisis.') : ''}</p>` : ''}</div>`;
  })();
  return viewTitle(navLabel('calendar'), L('Classes and due work, day by day', 'الحصص ومواعيد التسليم يوماً بيوم', 'Cours et travaux, jour par jour'), `<div class="row"><button onclick="linkCalendar()">🔗 ${L('Link to my calendar', 'ربط بتقويمي', 'Lier à mon agenda')}</button><button class="secondary" onclick="downloadIcs()">📅 ${L('Download for my phone', 'تنزيل لهاتفي', 'Télécharger')}</button></div>`)
    + `<div class="panel calwrap"><div class="calbar"><button class="secondary tablebtn" onclick="calShift(-1)" aria-label="${esc(L('Previous month', 'الشهر السابق', 'Mois précédent'))}">${lang === 'ar' ? '›' : '‹'}</button><h2>${esc(monthName)}</h2><button class="secondary tablebtn" onclick="calShift(1)" aria-label="${esc(L('Next month', 'الشهر التالي', 'Mois suivant'))}">${lang === 'ar' ? '‹' : '›'}</button><button class="secondary tablebtn" onclick="calToday()">${L('Today', 'اليوم', 'Aujourd’hui')}</button></div>${grid}</div>` + dayList;
}
/* Linked calendars: each class has a secret feed (classes and due work only, no meeting links or names of students).
   Teachers' and admins' apps keep it up to date; Google, Outlook or Apple read it through pathwayslearn.com/api/cal. */
const CAL_FEED = 'https://www.pathwayslearn.com/api/cal';
const feedKey = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789', r = crypto.getRandomValues(new Uint8Array(20)); return Array.from(r, b => a[b % a.length]).join(''); };
const strHash = t => { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return String(h >>> 0); };
function courseFeedIcs(c) {
  const clean = x => String(x || '').replace(/[\\,;]/g, ' ').replace(/[\r\n]+/g, ' ');
  const lines = ttIcsLines(clean, (S.timetable || []).filter(x => x.courseId === c.id), true);
  const from = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
  (S.assignments || []).filter(a => a.courseId === c.id && a.due && a.due >= from && a.published !== false).forEach(a => {
    const d = a.due.replace(/-/g, ''), n = new Date(a.due + 'T12:00:00'); n.setDate(n.getDate() + 1);
    lines.push('BEGIN:VEVENT', 'UID:due-' + a.id + '@pathways-lms', 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + ymd(n).replace(/-/g, ''), 'SUMMARY:' + clean(L('Due', 'تسليم', 'À rendre') + ': ' + a.title + ' (' + c.title + ')'), 'DESCRIPTION:' + clean(L('Open Pathways LMS to see the work.', 'افتحي Pathways LMS لرؤية العمل.', 'Ouvrez Pathways LMS.')), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean(L('Due tomorrow', 'التسليم غداً', 'À rendre demain') + ': ' + a.title), 'TRIGGER:-PT7H', 'END:VALARM', 'END:VEVENT');
  });
  return lines.join('\r\n');
}
let feedTimer = null, feedBusy = false;
// Each course's feed is written at most once per change in this session, even when a write is refused,
// so a refused write never starts a loop of redraws every few seconds.
const feedTried = new Map();
function scheduleFeedSync() { if (!canTeach() || !fb || !me) return; clearTimeout(feedTimer); feedTimer = setTimeout(syncFeeds, 4000); }
async function syncFeeds() {
  if (feedBusy || !canTeach()) return; feedBusy = true;
  for (const c of myCourses()) {
    try {
      const ics = courseFeedIcs(c); if (ics.length > 180000) continue;
      const k = 'pwfeed:' + sid() + ':' + c.id, h = strHash(ics) + ':' + (c.feedId || '');
      if (c.feedId && localStorage.getItem(k) === h) continue;
      if (feedTried.get(k) === h) continue; feedTried.set(k, h);
      let fid = c.feedId;
      if (!fid) { fid = feedKey(); await F.updateDoc(sdoc('courses', c.id), { feedId: fid }); c.feedId = fid; }
      await F.setDoc(F.doc(fb.fs, 'calfeeds', fid), { schoolId: sid(), courseId: c.id, ics, updatedBy: uid(), updatedAt: F.serverTimestamp() });
      localStorage.setItem(k, strHash(ics) + ':' + fid);
    } catch (e) { console.warn('calendar feed', e && e.code); }
  }
  feedBusy = false;
}
function myFeedIds() {
  const cs = isParent() ? Object.values(S.kidCourses || {}).flat() : isTeacher() ? myCourses() : (S.courses || []);
  return [...new Set(cs.map(c => c.feedId).filter(f => /^[A-Za-z0-9]{20}$/.test(f || '')))].slice(0, 30);
}
function calLinkUrl() { const ids = myFeedIds(); return ids.length ? CAL_FEED + '?f=' + ids.join('.') : ''; }
function linkCalendar() {
  const url = calLinkUrl(), web = url.replace(/^https:/, 'webcal:'), e = encodeURIComponent;
  if (!url) return modal(`<h3>🔗 ${L('Link to my calendar', 'ربط بتقويمي', 'Lier à mon agenda')}</h3><p>${L('Your classes don’t have a calendar link yet. It appears once your teacher opens Pathways LMS.', 'لا يوجد رابط تقويم لحصصك بعد. سيظهر بعد أن يفتح معلمك Pathways LMS.', 'Pas encore de lien. Il apparaît quand votre enseignant ouvre Pathways LMS.')}</p><div class="row"><button class="secondary" onclick="closeModal()">${t('close')}</button></div>`);
  modal(`<h3>🔗 ${L('Link to my calendar', 'ربط بتقويمي', 'Lier à mon agenda')}</h3>
    <p class="hint">${L('Pick the calendar you use with your email. Your classes, repeat days and due work will show there and keep updating by themselves.', 'اختاري التقويم الذي تستخدمينه مع بريدك. ستظهر الحصص وأيام التكرار ومواعيد التسليم هناك وتتحدث تلقائياً.', 'Choisissez l’agenda de votre e-mail. Vos cours s’y afficheront et se mettront à jour seuls.')}</p>
    <div class="callinks">
      <a class="bigopt" href="https://calendar.google.com/calendar/render?cid=${e(web)}" target="_blank" rel="noopener"><b>Google Calendar</b><span>${L('Gmail or school Google account', 'Gmail أو حساب Google المدرسي', 'Gmail ou compte Google de l’école')}</span></a>
      <a class="bigopt" href="https://outlook.live.com/calendar/0/addfromweb?url=${e(url)}&name=${e('Pathways LMS')}" target="_blank" rel="noopener"><b>Outlook</b><span>Outlook.com · Hotmail · Live</span></a>
      <a class="bigopt" href="https://outlook.office.com/calendar/0/addfromweb?url=${e(url)}&name=${e('Pathways LMS')}" target="_blank" rel="noopener"><b>Outlook ${L('work or school', 'للعمل أو المدرسة', 'pro ou école')}</b><span>Microsoft 365</span></a>
      <a class="bigopt" href="${esc(web)}"><b>iPhone · Mac</b><span>${L('Apple Calendar', 'تقويم Apple', 'Calendrier Apple')}</span></a>
    </div>
    <p class="hint">${L('Other calendar? Copy this link and add it as a calendar “from URL”.', 'تقويم آخر؟ انسخي الرابط وأضيفيه كتقويم «من رابط».', 'Autre agenda ? Copiez ce lien et ajoutez-le « par URL ».')}</p>
    <div class="row"><input id="calUrl" readonly value="${esc(url)}" style="flex:1" onclick="this.select()"/><button class="secondary tablebtn" onclick="copyText(document.getElementById('calUrl').value, this)">${L('Copy', 'نسخ', 'Copier')}</button></div>
    <p class="hint">${L('Linked calendars check for changes every few hours, so a new class can take a little while to appear there. Pathways LMS always shows it straight away.', 'التقويمات المرتبطة تتحقق من التغييرات كل بضع ساعات، لذا قد تتأخر الحصة الجديدة قليلاً هناك. يعرضها Pathways LMS فوراً.', 'Les agendas liés se mettent à jour toutes les quelques heures.')} ${L('The link shows class times and due work only. Keep it to yourself.', 'الرابط يعرض مواعيد الحصص والتسليم فقط. احتفظي به لنفسك.', 'Le lien ne montre que les horaires et les échéances. Gardez-le pour vous.')}</p>
    <div class="row"><button class="secondary" onclick="closeModal()">${t('close')}</button></div>`);
}
function downloadIcs() {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Pathways LMS//EN'];
  const clean = x => String(x || '').replace(/[\\,;]/g, ' ').replace(/\n/g, ' ');
  calendarItems().forEach(a => { const d = a.due.replace(/-/g, ''); lines.push('BEGIN:VEVENT', 'UID:' + a.id + '@pathways-lms', 'DTSTART;VALUE=DATE:' + d, 'SUMMARY:' + clean((a.course ? a.course + ': ' : '') + a.title), 'END:VEVENT'); });
  lines.push(...ttIcsLines(clean));
  lines.push('END:VCALENDAR');
  download('roots-calendar.ics', lines.join('\r\n'), 'text/calendar');
}

/* ---------- messages ---------- */
let openChat = null;
const unreadCount = () => (S.msgIn || []).filter(m => !m.read).length;
function msgPeople() {
  // Who this person may write to: always someone teaching (or the school admin) on one side.
  let p = [];
  if (isAdmin()) p = S.users.filter(u => u.approved && u.id !== uid());
  else if (isTeacher()) { const cls = myCourses().map(c => c.grade + '|' + c.class); p = S.students.filter(u => u.approved && cls.includes(u.grade + '|' + u.class)); }
  else if (isStudent()) p = S.courses.map(c => ({ id: c.teacherId, name: c.teacherName || L('Teacher', 'المعلم', 'Enseignant'), role: 'teacher' }));
  else if (isParent()) Object.values(S.kidCourses).flat().forEach(c => p.push({ id: c.teacherId, name: c.teacherName || L('Teacher', 'المعلم', 'Enseignant'), role: 'teacher' }));
  (S.msgIn || []).forEach(m => p.push({ id: m.from, name: m.fromName, role: m.fromRole }));
  const seen = new Set(); return p.filter(x => x.id && !seen.has(x.id) && seen.add(x.id) && x.id !== uid());
}
function inboxPage() {
  const all = [...(S.msgIn || []), ...(S.msgOut || [])];
  const other = m => m.from === uid() ? m.to : m.from;
  const names = {}; all.forEach(m => { names[m.from] = m.fromName; names[m.to] = m.toName; });
  const chats = [...new Set(all.sort((a, b) => ts(b) - ts(a)).map(other))];
  const compose = `<button onclick="newMessage()">+ ${L('New message', 'رسالة جديدة', 'Nouveau message')}</button>`;
  if (openChat) {
    const thread = all.filter(m => other(m) === openChat).sort((a, b) => ts(a) - ts(b));
    thread.filter(m => m.to === uid() && !m.read).forEach(m => F.updateDoc(sdoc('messages', m.id), { read: true }).catch(() => {}));
    return `<p><a href="#" onclick="openChatWith(null);return false">← ${navLabel('inbox')}</a></p>` + viewTitle(esc(names[openChat] || ''), '')
      + `<div class="panel">${thread.map(m => `<div class="item" style="${m.from === uid() ? 'margin-inline-start:15%' : 'margin-inline-end:15%'}"><div class="hint">${esc(m.from === uid() ? L('You', 'أنت', 'Vous') : m.fromName)} · ${esc(m.date || '')}</div><div>${esc(m.body).replace(/\n/g, '<br>')}</div>${m.from !== uid() ? trLink(m.body) : ''}</div>`).join('')}
      <div class="field"><textarea id="mBody" placeholder="${L('Write a reply…', 'اكتبي ردّاً…', 'Écrire une réponse…')}"></textarea></div><button onclick="sendMessage('${esc(openChat)}')">${L('Send', 'إرسال', 'Envoyer')}</button></div>`;
  }
  return viewTitle(navLabel('inbox'), L('Messages between teachers, students and parents in your school', 'رسائل بين المعلمين والطلاب وأولياء الأمور في مدرستك', 'Messages entre enseignants, élèves et parents'), compose)
    + `<div class="panel">${chats.map(id => { const last = all.filter(m => other(m) === id).sort((a, b) => ts(b) - ts(a))[0]; const un = (S.msgIn || []).filter(m => m.from === id && !m.read).length;
      return `<div class="item lessonrow" onclick="openChatWith('${esc(id)}')"><div class="row space"><strong>${esc(names[id] || '')}</strong>${un ? `<span class="pill red">${un}</span>` : ''}</div><div class="hint">${esc(String(last.body || '').slice(0, 90))}</div></div>`; }).join('') || `<div class="empty">${L('No messages yet', 'لا توجد رسائل بعد', 'Aucun message')}</div>`}</div>`;
}
const ts = m => (m.createdAt && m.createdAt.toMillis ? m.createdAt.toMillis() : Date.now());
function openChatWith(id) { openChat = id; render(); }
function newMessage() {
  const ppl = msgPeople();
  if (!ppl.length) return notify(L('There is no one you can message yet.', 'لا يوجد من يمكنك مراسلته بعد.', 'Personne à qui écrire pour le moment.'));
  modal(`<h2>${L('New message', 'رسالة جديدة', 'Nouveau message')}</h2>${formSelect(L('To', 'إلى', 'À'), 'mTo', ppl.map(x => x.id), ppl[0].id, id => { const x = ppl.find(y => y.id === id); return x.name + (x.grade ? ` · ${x.grade} ${x.class}` : ''); })}
  <div class="field"><textarea id="mBody"></textarea></div><div class="row"><button onclick="sendMessage(val('mTo'), true)">${L('Send', 'إرسال', 'Envoyer')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function sendMessage(to, fromModal) {
  const body = val('mBody').trim(); if (!body) return;
  const p = msgPeople().find(x => x.id === to) || {};
  const toName = p.name || (([...(S.msgIn || [])].find(m => m.from === to) || {}).fromName) || '';
  if (fromModal) closeModal();
  if (await guard(() => F.addDoc(F.collection(fb.fs, 'schools', sid(), 'messages'), { from: uid(), fromName: me.name || '', fromRole: me.role, to, toName, body: body.slice(0, 4000), date: today(), read: false, createdAt: F.serverTimestamp() }))) { openChat = to; render(); }
}

/* ---------- progress (student) and children (parent) ---------- */
/* ---------- simple school layout: Home, Stream, Classwork (units), People, Grades ---------- */
const COURSE_COLORS = ['#e06470', '#3a8a4e', '#2f5a37', '#5a9f68', '#d9667a'];
// Colours a teacher can pick for a class (Pathways and Roots palette). Light ones get dark text.
const COLOUR_NAMES = { '#e06470': ['Watermelon', 'بطيخي', 'Pastèque'], '#d9667a': ['Rose', 'وردي', 'Rose'], '#e0705a': ['Coral', 'مرجاني', 'Corail'], '#3a8a4e': ['Green', 'أخضر', 'Vert'], '#2f5a37': ['Forest', 'أخضر غامق', 'Forêt'], '#5a9f68': ['Leaf', 'ورقي', 'Feuille'], '#fde047': ['Sun', 'أصفر', 'Soleil'], '#9fd29a': ['Mint', 'نعناعي', 'Menthe'], '#2f8f5b': ['Teal green', 'أخضر زيتي', 'Vert sarcelle'], '#ef8fa0': ['Pink', 'زهري', 'Rose clair'] };
const colourName = c => { const n = COLOUR_NAMES[c]; return n ? L(n[0], n[1], n[2]) : c; };
const COURSE_PALETTE = ['#e06470', '#d9667a', '#e0705a', '#3a8a4e', '#2f5a37', '#5a9f68', '#fde047', '#9fd29a'];
const LIGHT_COLORS = ['#fde047', '#9fd29a'];
const courseInk = c => LIGHT_COLORS.includes(courseColor(c)) ? '#22382a' : '#fff';
const courseColor = c => (c && COURSE_PALETTE.includes(c.color)) ? c.color : COURSE_COLORS[[...String((c && c.id) || '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % COURSE_COLORS.length];
function unitField(id, v) {
  const c = S.courses.find(x => x.id === openCourse);
  const units = [...new Set([...S_lessons, ...S.assignments].filter(x => !c || x.courseId === c.id).map(x => x.unit).filter(Boolean))];
  return `<div class="field"><label for="${id}">${L('Unit (optional)', 'الوحدة (اختياري)', 'Unité (facultatif)')}</label><input id="${id}" list="${id}List" value="${esc(v || '')}" maxlength="80" placeholder="${L('e.g. Unit 2: Noon sakinah', 'مثال: الوحدة ٢: النون الساكنة', 'ex. Unité 2')}"><datalist id="${id}List">${units.map(u => `<option value="${esc(u)}">`).join('')}</datalist></div>`;
}
function openWork(cid, kind, id) { openCourseView(cid); if (kind === 'lesson') showLesson(id); else showAssign(id); }
function workRow(a, c) {
  const sub = isStudent() ? subFor(a.id, uid()) : null, n = S.subs.filter(x => x.assignmentId === a.id).length;
  return `<div class="workrow" onclick="showAssign('${esc(a.id)}')"><span class="wicon ${a.type}">${a.type === 'quiz' ? '✎' : '▤'}</span><div class="grow"><strong>${esc(a.title)}</strong><div class="hint">${L('Due', 'التسليم', 'Pour le')} ${fmtDate(a.due)} · ${a.points || 0} ${L('pts', 'درجة', 'pts')}${a.skill ? ' · ' + esc(a.skill) : ''}</div></div>${a.published ? '' : `<span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>`}${isStudent() ? (afterDone(a) ? subStatus(a, sub) : `<span class="pill">🔒 ${L('Opens after', 'يُفتح بعد', 'S’ouvre après')} ${esc((S.assignments.find(x => x.id === a.after) || {}).title || '')}</span>`) : canTeach() ? `<span class="pill">${n} ${L('handed in', 'سلّموا', 'rendus')}</span>${a.releaseOn && a.releaseOn > today() ? `<span class="pill gold">${L('Shows from', 'يظهر من', 'Visible dès')} ${fmtDate(a.releaseOn)}</span>` : ''}` : ''}</div>`;
}
function classwork(c, editable) {
  const ls = S_lessons.slice(), as = S.assignments.filter(a => a.courseId === c.id).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9')));
  const units = []; const unitOf = x => x.unit || '';
  ls.forEach(l => { if (!units.includes(unitOf(l))) units.push(unitOf(l)); }); as.forEach(a => { if (!units.includes(unitOf(a))) units.push(unitOf(a)); });
  units.sort((a, b) => (a === '') - (b === '') || a.localeCompare(b, undefined, { numeric: true }));
  const add = editable ? `<div class="row addrow"><button onclick="editLesson('new')">+ ${L('Lesson', 'درس', 'Leçon')}</button><button onclick="editMaterial('new')">+ ${L('Material', 'مادة', 'Support')}</button><button onclick="editAssign('new','task')">+ ${L('Assignment', 'تكليف', 'Devoir')}</button><button onclick="editAssign('new','quiz')">+ ${L('Quiz', 'اختبار', 'Quiz')}</button><button class="secondary" onclick="openImport()">⇪ ${L('Import', 'استيراد', 'Importer')}</button>${ls.length > 1 ? `<button class="secondary" aria-pressed="${cwArrange}" onclick="toggleCwArrange()">${cwArrange ? '✓ ' + L('Done arranging', 'تم الترتيب', 'Terminer') : '↕ ' + L('Arrange lessons', 'رتّب الدروس', 'Organiser')}</button>` : ''}</div>` : '';
  const arr = editable && cwArrange;
  const body = units.map((u, ui) => `<div class="unit"><h2>${u ? esc(u) : (units.length > 1 ? L('Other work', 'أعمال أخرى', 'Autres travaux') : L('Lessons and work', 'الدروس والأعمال', 'Leçons et travaux'))}</h2>
    ${ls.filter(l => unitOf(l) === u).sort((a, b) => (a.kind === 'material') - (b.kind === 'material') || (a.order || 0) - (b.order || 0)).map(l => arr ? cwArrRow(l, `cw${ui}${l.kind === 'material' ? 'm' : 'l'}`) : `<div class="workrow" onclick="showLesson('${esc(l.id)}')"><span class="wicon ${l.kind === 'material' ? 'material' : 'lesson'}">${l.kind === 'material' ? '📎' : '▶'}</span><div class="grow"><strong>${esc(l.title)}</strong>${l.kind === 'material' ? `<div class="hint">${L('Material', 'مادة', 'Support')}${l.links ? ' · ' + String(l.links).split('\n').filter(x => x.trim()).length + ' ' + L('items', 'عناصر', 'éléments') : ''}</div>` : l.objective ? `<div class="hint">${esc(l.objective)}</div>` : ''}</div>${l.published ? '' : `<span class="pill gold">${L('Draft', 'مسودة', 'Brouillon')}</span>`}${l.kind === 'material' ? '' : '<span class="pill e2">E²</span>'}</div>`).join('')}
    ${as.filter(a => unitOf(a) === u).map(a => workRow(a, c)).join('')}</div>`).join('');
  return add + (arr ? `<div class="notice arrangenote">↕ ${L('Drag a lesson or material by its ⠿ handle to a new place in its unit, or use the arrows.', 'اسحب الدرس أو المادة من المقبض ⠿ إلى مكان جديد في وحدته، أو استخدم الأسهم.', 'Glissez une leçon par sa poignée ⠿, ou utilisez les flèches.')}</div>` : '') + e2ImportBanner() + (body || `<div class="panel empty">${L('Nothing here yet', 'لا شيء بعد', 'Rien pour le moment')}</div>`) + histNote();
}
/* Arrange lessons: drag within a unit (lessons among lessons, materials among materials), or tap the arrows. */
let cwArrange = false;
function toggleCwArrange() { cwArrange = !cwArrange; render(); }
function cwArrRow(l, g) {
  return `<div class="workrow arr" data-sort="${g}" data-id="${esc(l.id)}" data-label="${esc(l.title)}"><span class="draghandle" data-handle="1" data-kbd-drag="1" tabindex="0" role="button" aria-label="${L('Move', 'تحريك', 'Déplacer')} ${esc(l.title)}: ${L('press Space, then the arrow keys', 'اضغط المسافة ثم الأسهم', 'Espace puis flèches')}">⠿</span><span class="wicon ${l.kind === 'material' ? 'material' : 'lesson'}">${l.kind === 'material' ? '📎' : '▶'}</span><div class="grow"><strong>${esc(l.title)}</strong></div><button type="button" class="secondary tablebtn" onclick="nudgeCw('${g}','${esc(l.id)}',-1)" aria-label="${L('Move up', 'تحريك لأعلى', 'Monter')}">↑</button><button type="button" class="secondary tablebtn" onclick="nudgeCw('${g}','${esc(l.id)}',1)" aria-label="${L('Move down', 'تحريك لأسفل', 'Descendre')}">↓</button></div>`;
}
// The unit's own order numbers are handed out again in the new order, so other units keep their places.
async function placeLessons(ids) {
  const ls = ids.map(id => S_lessons.find(x => x.id === id)).filter(Boolean); if (ls.length < 2) return;
  const vals = ls.map(l => Number(l.order) || 0).sort((a, b) => a - b);
  for (let i = 1; i < vals.length; i++) if (vals[i] <= vals[i - 1]) vals[i] = vals[i - 1] + 1;
  const writes = []; ls.forEach((l, i) => { if ((Number(l.order) || 0) !== vals[i]) { l.order = vals[i]; writes.push([l.id, vals[i]]); } });
  S_lessons.sort((a, b) => (a.order || 0) - (b.order || 0)); render();
  if (!writes.length) return;
  const res = await Promise.allSettled(writes.map(([id, o]) => F.updateDoc(sdoc('lessons', id), { order: o, updatedBy: uid(), updatedAt: F.serverTimestamp() })));
  if (res.some(x => x.status === 'rejected')) notify(t('writeErr'));
}
function nudgeCw(g, id, dir) {
  const ids = [...document.querySelectorAll(`[data-sort="${g}"]`)].map(el => el.dataset.id), i = ids.indexOf(id), j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  ids.splice(i, 1); ids.splice(j, 0, id); placeLessons(ids);
  setTimeout(() => { const el = document.querySelector(`[data-sort="${g}"][data-id="${CSS.escape(id)}"] .draghandle`); if (el) el.focus(); }, 60);
}
function newsFor(g, c) { return (S.news || []).filter(n => n.audience === 'school' || (n.grade === g && n.class === c)).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))); }
function newsCard(n) { return `<div class="post"><div class="row space"><strong>${esc(n.title)}</strong><span class="hint">${esc(n.date || '')}</span></div><p>${esc(n.body || '').replace(/\n/g, '<br>')}</p><div class="hint">${esc(n.authorName || '')} · ${trLink(n.title + '\n\n' + (n.body || ''))}</div></div>`; }
function courseStream(c) {
  const now = today(), due = S.assignments.filter(a => a.courseId === c.id && a.due && a.due >= now).sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 5);
  const times = ttAll().filter(x => x.courseId === c.id), nextDates = []; { const d0 = new Date(); for (let i = 0; i < 28 && nextDates.length < 3; i++) { const d = ymd(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i)); slotsOn(d).filter(x => x.courseId === c.id && (i > 0 || String(x.start || '') > nowHM())).forEach(x => nextDates.length < 3 && nextDates.push([d, x])); } }
  const timesBox = (times.length || canTeach()) ? `<div class="panel"><h3>🗓 ${L('Class times', 'مواعيد الحصص', 'Horaires')}</h3>${times.map(x => `<div class="mini"><b>${x.repeat === 'once' ? esc(fmtDate(x.date)) : (x.days || []).map(i => dayName(i, 'short')).join(' · ')}</b> <span class="hint">${fmtTime(x.start)} · ${Number(x.minutes) || 45} ${L('min', 'دقيقة', 'min')}${x.title ? ' · ' + esc(x.title) : ''}</span></div>`).join('') || `<p class="hint">${L('No class times yet.', 'لا توجد مواعيد بعد.', 'Pas encore d’horaires.')}</p>`}${nextDates.length ? `<p class="hint" style="margin-top:8px">${L('Next', 'التالي', 'Prochains')}: ${nextDates.map(([d, x]) => `${esc(new Date(d + 'T12:00:00').toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'short' }))} ${fmtTime(x.start)}`).join(' · ')}</p>` : ''}${canTeach() ? `<p><button class="secondary tablebtn" onclick="scheduleClass(null,null,'${esc(c.id)}')">＋ ${L('Schedule a class', 'جدولة حصة', 'Planifier un cours')}</button></p>` : ''}</div>` : '';
  return `<div class="streamgrid"><div>${timesBox}<div class="panel"><h3>${L('Coming up', 'المواعيد القادمة', 'À venir')}</h3>${due.map(a => `<div class="mini" onclick="showAssign('${esc(a.id)}')"><b>${fmtDate(a.due)}</b> ${esc(a.title)}</div>`).join('') || `<div class="hint">${L('Nothing due soon', 'لا شيء مستحق قريباً', 'Rien de prévu')}</div>`}</div></div>
  <div>${(isAdmin() || isTeacher()) ? `<p><button class="secondary" onclick="editNews()">+ ${L('Post an announcement', 'نشر إعلان', 'Publier une annonce')}</button></p>` : ''}${newsFor(c.grade, c.class).map(newsCard).join('') || `<div class="panel empty">${L('No announcements yet', 'لا توجد إعلانات بعد', 'Aucune annonce')}</div>`}</div></div>`;
}
function coursePeople(c) {
  const r = rosterFor(c.grade, c.class);
  return `<div class="panel"><h2>${L('Teachers', 'المعلمون', 'Enseignants')}</h2>${courseStaff(c).map(p => `<div class="person"><span class="avatar">${esc((p.name || '?').slice(0, 1))}</span><span class="grow">${esc(p.name || '')}</span>${p.tag ? `<span class="pill${p.sub ? ' gold' : ''}">${esc(p.tag)}</span>` : ''}</div>`).join('')}
  <h2 style="margin-top:18px">${L('Students', 'الطلاب', 'Élèves')} <span class="hint">${r.length}</span></h2>${r.map(st => `<div class="person"><span class="avatar">${esc(String(st.name || '?').slice(0, 1))}</span><span class="grow">${esc(st.name)}</span><button class="tablebtn secondary" onclick="openChatWith('${esc(st.id)}')">✉</button><button class="tablebtn secondary" onclick="openReport('${esc(st.id)}')">${L('Report', 'تقرير', 'Bulletin')}</button></div>`).join('') || `<div class="hint">—</div>`}</div>`;
}
function courseGrades(c) {
  if (canTeach()) { gbCourse = c.id; return `<p><button onclick="go('gradebook')">${L('Open the gradebook for this course', 'فتح سجل الدرجات لهذا المقرر', 'Ouvrir le carnet de ce cours')}</button></p>`; }
  const as = S.assignments.filter(a => a.courseId === c.id), subs = S.subs.filter(x => as.find(a => a.id === x.assignmentId));
  return skillsPanel(as, subs, [c]) + `<div class="panel">${progressTable(as, subs, [c])}</div>`;
}
function todoList() {
  if (isStudent()) {
    const items = S.assignments.filter(a => released(a) && afterDone(a)).filter(a => { const x = S.subs.find(y => y.assignmentId === a.id); return !x || x.status === 'retake'; }).sort((a, b) => String(a.due || '9').localeCompare(String(b.due || '9'))).slice(0, 7);
    return items.map(a => { const c = S.courses.find(x => x.id === a.courseId) || {}; return `<div class="todo" onclick="openWork('${esc(a.courseId)}','assign','${esc(a.id)}')"><span class="dot" style="background:${courseColor(c)}"></span><div class="grow"><strong>${esc(a.title)}</strong><div class="hint">${esc(c.title || '')} · ${fmtDate(a.due)}</div></div>${isLate(a) ? `<span class="pill red">${L('Missing', 'لم يُسلَّم', 'Manquant')}</span>` : `<span class="pill gold">${L('To do', 'مطلوب', 'À faire')}</span>`}</div>`; }).join('');
  }
  if (isTeacher()) {
    const by = {}; markable().forEach(x => { by[x.assignmentId] = (by[x.assignmentId] || 0) + 1; });
    return Object.entries(by).map(([aid, n]) => { const a = S.assignments.find(x => x.id === aid) || { title: '…', courseId: '' }, c = S.courses.find(x => x.id === a.courseId) || {}; return `<div class="todo" onclick="openWork('${esc(a.courseId)}','assign','${esc(aid)}')"><span class="dot" style="background:${courseColor(c)}"></span><div class="grow"><strong>${esc(a.title)}</strong><div class="hint">${esc(c.title || '')} · ${esc(c.grade || '')} ${esc(c.class || '')}</div></div><span class="pill red">${n} ${L('to mark', 'للتصحيح', 'à corriger')}</span></div>`; }).join('');
  }
  if (isParent()) return Object.values(S.kids).map(k => { const as = S.kidAssign[k.id] || [], subs = S.kidSubs[k.id] || []; const miss = as.filter(a => !subs.find(x => x.assignmentId === a.id) && isLate(a)).length, open = as.filter(a => !subs.find(x => x.assignmentId === a.id) && !isLate(a)).length;
    return `<div class="todo" onclick="go('children')"><span class="avatar">${esc(String(k.name || '?').slice(0, 1))}</span><div class="grow"><strong>${esc(k.name)}</strong><div class="hint">${esc(k.grade)} · ${esc(k.class)}</div></div>${miss ? `<span class="pill red">${miss} ${L('missing', 'لم تُسلَّم', 'manquants')}</span>` : ''}<span class="pill gold">${open} ${L('to do', 'مطلوبة', 'à faire')}</span></div>`; }).join('');
  if (isAdmin()) { const w = (S.users || []).filter(u => !u.approved).length; return w ? `<div class="todo" onclick="go('members')"><div class="grow"><strong>${L('New members waiting for approval', 'أعضاء جدد بانتظار الاعتماد', 'Nouveaux membres à approuver')}</strong></div><span class="pill red">${w}</span></div>` : ''; }
  return '';
}
/* ---------- work thermometer on Home (see thermo.js) ---------- */
const thNames = () => [L('All clear', 'كل شيء على ما يرام', 'Tout va bien'), L('Coming up', 'أعمال قادمة', 'À venir'), L('Due soon', 'مطلوب قريباً', 'Bientôt dû'), L('Act now', 'يحتاج تصرّفاً الآن', 'À faire maintenant')];
const pl = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const tsDay = v => v && v.toDate ? v.toDate().toISOString().slice(0, 10) : (typeof v === 'string' ? v.slice(0, 10) : '');
function thWorkItems(assigns, subs, who) {
  const pre = who ? who + ': ' : '';
  return TH.studentWork(assigns, subs, today()).map(x => {
    const a = x.a, c = (S.courses.find(y => y.id === a.courseId) || Object.values(S.kidCourses).flat().find(y => y.id === a.courseId) || {}).title || '';
    const when = { late: L(`late, was due ${fmtDate(a.due)}`, `متأخر، كان مطلوباً يوم ${fmtDate(a.due)}`, `en retard, prévu le ${fmtDate(a.due)}`), retake: L('the teacher asked for another try', 'طلب المعلم محاولة أخرى', 'le professeur demande un nouvel essai'),
      today: L('due today', 'مطلوب اليوم', 'pour aujourd’hui'), tomorrow: L('due tomorrow', 'مطلوب غداً', 'pour demain'), week: L(`due ${fmtDate(a.due)}`, `مطلوب يوم ${fmtDate(a.due)}`, `pour le ${fmtDate(a.due)}`) }[x.kind];
    return { lvl: x.lvl, text: `${pre}${a.title}${c ? ' (' + c + ')' : ''} · ${when}`, act: who ? "go('children')" : `openWork('${esc(a.courseId)}','assign','${esc(a.id)}')` };
  });
}
// School admins: work waiting to be marked across the school, counted on the server (about 1 read per 1,000 hand-ins), at most every 30 minutes.
let thCounts = { key: '', at: 0, total: null, old: null };
async function thLoadCounts() {
  const key = sid(); if (!key || quotaHit || (thCounts.key === key && Date.now() - thCounts.at < 30 * 60e3)) return;
  thCounts = { key, at: Date.now(), total: thCounts.key === key ? thCounts.total : null, old: thCounts.key === key ? thCounts.old : null, st: thCounts.key === key ? thCounts.st : null, gone: thCounts.key === key ? thCounts.gone : null };
  const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), q = [F.where('status', '==', 'submitted')];
  try {
    const [a, b] = await Promise.all([F.getCountFromServer(F.query(scol('submissions'), ...q)), F.getCountFromServer(F.query(scol('submissions'), ...q, F.where('submittedOn', '<=', weekAgo)))]);
    readsPending += 2; thCounts.total = a.data().count; thCounts.old = b.data().count; softRender();
    if (adminLite()) { // Home doesn't load every student, so count those away 2 weeks on the server (about 2 reads)
      const st = [F.where('schoolId', '==', key), F.where('role', '==', 'student'), F.where('approved', '==', true)], twoWeeks = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10);
      const [c, d] = await Promise.all([F.getCountFromServer(F.query(F.collection(fb.fs, 'users'), ...st)), F.getCountFromServer(F.query(F.collection(fb.fs, 'users'), ...st, F.where('seen', '<', twoWeeks)))]);
      readsPending += 2; thCounts.st = c.data().count; thCounts.gone = d.data().count; softRender();
    }
  } catch (e) { console.warn('thermometer counts', e); }
}
function thermoItems() {
  const out = [], asOf = today();
  if (isStudent()) out.push(...thWorkItems(S.assignments.filter(a => released(a) && afterDone(a)), S.subs));
  if (isParent()) Object.values(S.kids).forEach(k => {
    const first = String(k.name || '').split(' ')[0];
    out.push(...thWorkItems(S.kidAssign[k.id] || [], S.kidSubs[k.id] || [], first));
    const abs = (S.kidAtt[k.id] || []).filter(x => x.status === 'absent' && TH.days(x.date, asOf) >= 0 && TH.days(x.date, asOf) <= 1);
    if (abs.length) out.push({ lvl: 2, text: L(`${first} was marked absent on ${fmtDate(abs[0].date)}`, `سُجِّل ${first} غائباً يوم ${fmtDate(abs[0].date)}`, `${first} noté absent le ${fmtDate(abs[0].date)}`), act: "go('children')" });
  });
  if (isTeacher()) {
    const by = {};
    markable().forEach(x => { const age = TH.days(x.submittedOn || asOf, asOf) || 0, b = by[x.assignmentId] = by[x.assignmentId] || { n: 0, age: 0 }; b.n++; b.age = Math.max(b.age, age); });
    Object.entries(by).forEach(([aid, b]) => { const a = S.assignments.find(x => x.id === aid) || {};
      out.push({ lvl: TH.markLevel(b.age), text: L(`${a.title || '…'}: ${b.n} to mark${b.age >= 3 ? `, oldest ${b.age} days` : ''}`, `${a.title || '…'}: ${b.n} للتصحيح${b.age >= 3 ? `، أقدمها منذ ${b.age} أيام` : ''}`, `${a.title || '…'} : ${b.n} à corriger${b.age >= 3 ? `, le plus ancien ${b.age} jours` : ''}`), act: `openWork('${esc(a.courseId || '')}','assign','${esc(aid)}')` }); });
    const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10), mine = new Set(myCourses().flatMap(c => rosterFor(c.grade, c.class).map(s => s.id)));
    const away = S.students.filter(s => mine.has(s.id) && s.seen && s.seen < weekAgo).length;
    if (away) out.push({ lvl: away >= 3 ? 2 : 1, text: L(away === 1 ? '1 of your students hasn’t signed in for a week' : `${away} of your students haven’t signed in for a week`, `طلاب لم يسجّلوا الدخول منذ أسبوع: ${away}`, away === 1 ? '1 de vos élèves ne s’est pas connecté depuis une semaine' : `${away} de vos élèves ne se sont pas connectés depuis une semaine`) });
  }
  if (isAdmin()) {
    thLoadCounts();
    const wait = (S.users || []).filter(u => !u.approved), oldWait = wait.filter(u => { const d = tsDay(u.createdAt); return d && TH.days(d, asOf) >= 3; }).length;
    if (wait.length) out.push({ lvl: oldWait ? 3 : 2, text: L(`${pl(wait.length, 'new member', 'new members')} waiting for approval${oldWait ? `, ${oldWait} for 3 days or more` : ''}`, `أعضاء جدد بانتظار الاعتماد: ${wait.length}${oldWait ? `، منهم ${oldWait} منذ ٣ أيام أو أكثر` : ''}`, `${pl(wait.length, 'nouveau membre', 'nouveaux membres')} à approuver${oldWait ? `, dont ${oldWait} depuis 3 jours ou plus` : ''}`), act: "go('members')" });
    const open = allIssues().filter(i => !['closed', 'rejected', 'duplicate'].includes(i.status));
    const late = open.filter(i => i.due && i.due < asOf).length, urgent = open.filter(i => i.priority === 'Urgent').length, high = open.filter(i => i.priority === 'High').length;
    if (late) out.push({ lvl: 3, text: L(`${pl(late, 'concern', 'concerns')} past the target date`, `ملاحظات تجاوزت موعدها: ${late}`, `${pl(late, 'point', 'points')} en retard`), act: "go('concerns')" });
    if (urgent) out.push({ lvl: 3, text: L(`${pl(urgent, 'urgent concern', 'urgent concerns')} open`, `ملاحظات عاجلة مفتوحة: ${urgent}`, `${pl(urgent, 'point urgent ouvert', 'points urgents ouverts')}`), act: "go('concerns')" });
    if (high) out.push({ lvl: 2, text: L(`${pl(high, 'high-priority concern', 'high-priority concerns')} open`, `ملاحظات مهمة مفتوحة: ${high}`, `${pl(high, 'point prioritaire ouvert', 'points prioritaires ouverts')}`), act: "go('concerns')" });
    const rest = open.length - urgent - high; if (rest > 0) out.push({ lvl: 1, text: L(`${pl(rest, 'other open concern', 'other open concerns')}`, `ملاحظات أخرى مفتوحة: ${rest}`, `${pl(rest, 'autre point ouvert', 'autres points ouverts')}`), act: "go('concerns')" });
    if (thCounts.key === sid() && thCounts.total) {
      if (thCounts.old) out.push({ lvl: 3, text: L(`${pl(thCounts.old, 'hand-in', 'hand-ins')} waiting more than a week to be marked`, `أعمال مُسلَّمة تنتظر التصحيح منذ أكثر من أسبوع: ${thCounts.old}`, `${pl(thCounts.old, 'travail', 'travaux')} à corriger depuis plus d’une semaine`), act: "go('gradebook')" });
      const fresh = thCounts.total - (thCounts.old || 0); if (fresh > 0) out.push({ lvl: 1, text: L(`${pl(fresh, 'hand-in', 'hand-ins')} from this week waiting to be marked`, `أعمال مُسلَّمة هذا الأسبوع تنتظر التصحيح: ${fresh}`, `${pl(fresh, 'travail', 'travaux')} de cette semaine à corriger`), act: "go('gradebook')" });
    }
    const twoWeeks = new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10), st = adminLite() ? { length: thCounts.key === sid() ? thCounts.st || 0 : 0 } : S.students.filter(s => s.approved), gone = adminLite() ? (thCounts.key === sid() ? thCounts.gone || 0 : 0) : st.filter(s => s.seen && s.seen < twoWeeks).length;
    if (gone) out.push({ lvl: gone * 5 >= st.length ? 2 : 1, text: L(`${pl(gone, 'student hasn’t', 'students haven’t')} signed in for 2 weeks`, `طلاب لم يسجّلوا الدخول منذ أسبوعين: ${gone}`, `${pl(gone, 'élève', 'élèves')} sans connexion depuis 2 semaines`), act: "go('members')" });
  }
  if (isOwner) {
    if (usageAll !== null) { const p = Math.round(usageAll / FREE_READS * 100), lvl = TH.usageLevel(p);
      if (lvl) out.push({ lvl, text: L(`Free database use today: ${p}% of the daily limit`, `استخدام قاعدة البيانات المجاني اليوم: ${p}% من الحد اليومي`, `Utilisation gratuite aujourd’hui : ${p} % de la limite`), act: "go('schools')" }); }
    const ws = allSchools.filter(x => x.status === 'pending'); if (ws.length) { const old = ws.some(x => { const d = tsDay(x.createdAt); return d && TH.days(d, asOf) >= 3; });
      out.push({ lvl: old ? 3 : 2, text: L(`${pl(ws.length, 'new school', 'new schools')} waiting for your approval`, `مدارس جديدة بانتظار موافقتك: ${ws.length}`, `${pl(ws.length, 'école', 'écoles')} en attente de validation`), act: "go('schools')" }); }
  }
  return out.sort((a, b) => b.lvl - a.lvl);
}
function thermoPanel() {
  if (!me || isRep()) return '';
  const items = thermoItems(), lvl = TH.levelOf(items);
  const who = isParent() ? L('Your children’s work', 'أعمال أبنائك', 'Le travail de vos enfants') : isTeacher() ? L('Your classes', 'فصولك', 'Vos classes') : isAdmin() ? L('Your school', 'مدرستك', 'Votre école') : isStudent() ? L('Your work', 'أعمالك', 'Votre travail') : L('Pathways', 'Pathways', 'Pathways');
  const summary = [L('Nothing is waiting. Well done!', 'لا شيء ينتظر. أحسنت!', 'Rien n’attend. Bravo !'), L('Some work is coming up this week.', 'هناك أعمال قادمة هذا الأسبوع.', 'Du travail arrive cette semaine.'), L('Some work is due very soon.', 'هناك أعمال مطلوبة قريباً جداً.', 'Du travail est dû très bientôt.'), L('Some work is late or has waited too long.', 'هناك أعمال متأخرة أو انتظرت طويلاً.', 'Du travail est en retard ou attend depuis trop longtemps.')][lvl];
  return TH.draw({ items, names: thNames(), title: `🌡 ${who}`, summary, more: L('more', 'أخرى', 'de plus'), esc });
}
function homePage() {
  const cs = isParent() ? Object.values(S.kidCourses).flat() : myCourses();
  const todo = todoList();
  const news = (S.news || []).slice().sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 3);
  const up = calendarItems().filter(a => a.due >= today()).slice(0, 6);
  const card = c => `<div class="ccard" onclick="openCourseView('${esc(c.id)}')"><div class="cband" style="background:${courseColor(c)};color:${courseInk(c)}"><b>${esc(c.title)}</b><span>${esc(c.grade)} · ${esc(c.class)}${uniMode() && credits(c) ? ` · ${credits(c)} ${L('credits', 'ساعات', 'crédits')}` : ''}</span></div><div class="cbody"><span class="hint">${esc(c.teacherName || '')}${uniMode() && c.semester ? ' · ' + esc(c.semester) : ''}</span><span class="hint">${S.assignments.filter(a => a.courseId === c.id && a.due >= today()).length} ${L('coming up', 'قادمة', 'à venir')}</span></div></div>`;
  return `<div class="hello"><h1>${L('Welcome', 'أهلاً', 'Bienvenue')}, ${esc(/^(ustadh|ustadha|ustaz|ustaza|mr|mrs|ms|dr|sheikh)\.?$/i.test(String(me.name || '').split(' ')[0]) ? me.name : String(me.name || '').split(' ')[0])}</h1><div class="sub">${esc(school ? school.name : '')} · ${new Date().toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' })}</div></div>
  ${liveBanner()}${lang === 'ar' && me && !addrOk(me.addr) ? `<div class="panel" role="region" aria-label="صيغة المخاطبة"><b>${arAddr('كيف تحبّين أن يخاطبك التطبيق؟')}</b><p class="hint" style="margin:6px 0 10px">${arAddr('اختاري مرة واحدة، ويمكنك تغييرها من «حسابي».')}</p>${addrPicker(false)}</div>` : ''}${thermoPanel()}<div class="homegrid"><div>
    ${todayClasses()}${followUpPanel()}<div class="panel"><h2>${isTeacher() ? L('To mark', 'للتصحيح', 'À corriger') : L('To do', 'المطلوب', 'À faire')}</h2>${todo || `<div class="hint">${L('All caught up.', 'لا شيء متأخر.', 'Tout est à jour.')}</div>`}</div>
    ${cs.length ? `<h2 class="sectionh">${navLabel('courses')}</h2><div class="cgrid">${cs.map(card).join('')}</div>` : ''}
  </div><div>
    ${previewPanel()}<div class="panel"><h2>${L('Coming up', 'المواعيد القادمة', 'À venir')}</h2>${up.map(a => `<div class="mini" onclick="openWork('${esc(a.courseId)}','assign','${esc(a.id)}')"><b>${fmtDate(a.due)}</b> ${esc(a.title)}<div class="hint">${esc(a.course)}${a.who ? ' · ' + esc(a.who) : ''}</div></div>`).join('') || `<div class="hint">${L('Nothing due soon', 'لا شيء مستحق قريباً', 'Rien de prévu')}</div>`}<p><a href="#" onclick="go('calendar');return false">${navLabel('calendar')} →</a></p></div>
    <div class="panel"><h2>${navLabel('news')}</h2>${news.map(newsCard).join('') || `<div class="hint">—</div>`}</div>
  </div></div>`;
}
/* ---------- suggestion dropdowns (phrases from the E² Teaching Framework where noted) ---------- */
const IDEAS = {
  // E² Teaching Framework: Lesson Information · Learning Objectives
  objective: ['SWBAT explain the concept in their own words and give one real-life example.', 'SWBAT solve 5 problems independently and check their reasoning.', 'SWBAT recite the passage with correct tajwīd and name one adab from it.', 'SWBAT design a small experiment and predict its outcome.', 'SWBAT name where this knowledge points back to its Source.'],
  // E² Teaching Framework: Assessment · Success Criteria
  criteria: ['I can explain the concept in my own words with one example.', 'I can solve 4 of 5 problems correctly without help.', 'I can recite/read with no major errors and explain one meaning.', 'I can teach this idea to a younger student in 3 sentences.', 'I can name one of Allah’s Names that this points to.'],
  // E² Teaching Framework: Differentiation (Pillar 2)
  support: ['Provide a worked example next to the practice problems.', 'Reduce the number of items but keep the cognitive level the same.', 'Sentence stems for written responses: "This works because…"', 'Pair with a thoughtful peer who explains, not just tells the answer.', 'Confer 1:1 for two minutes during independent practice.'],
  extension: ['A challenge problem that requires applying the idea in a new domain.', '"Teach back" task: write a 4-step explanation a younger student could follow.', 'Open-ended investigation with multiple valid answers.', 'Connect today’s topic to a historical Muslim scholar who worked on it.'],
  rubric: ['Reads every letter from its correct place | Tajweed rules', 'Applies this week’s tajweed rule correctly | Tajweed rules', 'Recites smoothly without long pauses | Fluent recitation', 'Explains the meaning in own words | Understanding meaning', 'Writes complete sentences with correct spelling | Writing', 'Uses the new words correctly | Vocabulary', 'Gives one real-life example | Understanding', 'Work is complete and handed in on time | Organisation']
};
const ACTIVITIES = () => [
  [L('Recitation recording', 'تسجيل تلاوة', 'Enregistrement de récitation'), L('Record yourself reciting [passage] slowly and clearly. Share the recording link here.', 'سجّل تلاوتك لـ [المقطع] بتأنٍّ ووضوح، وضع رابط التسجيل هنا.', 'Enregistrez votre récitation de [passage] et collez le lien ici.')],
  [L('Find and sort', 'ابحث وصنّف', 'Trouver et classer'), L('Find [number] examples of [rule or idea] in [text] and sort them into groups. Explain one of them.', 'ابحث عن [عدد] أمثلة على [القاعدة أو الفكرة] في [النص] وصنّفها في مجموعات، واشرح مثالاً واحداً.', 'Trouvez [nombre] exemples de [règle] dans [texte] et classez-les.')],
  [L('Write and explain', 'اكتب واشرح', 'Écrire et expliquer'), L('Write [number] sentences explaining [topic] in your own words, with one example.', 'اكتب [عدد] جمل تشرح فيها [الموضوع] بكلماتك مع مثال واحد.', 'Écrivez [nombre] phrases pour expliquer [sujet] avec un exemple.')],
  [L('Worksheet', 'ورقة عمل', 'Fiche d’exercices'), L('Complete the worksheet, then check your answers against today’s success criteria.', 'أكمل ورقة العمل، ثم راجع إجاباتك بمعايير النجاح لدرس اليوم.', 'Complétez la fiche puis vérifiez avec les critères de réussite.')],
  [L('Teach back', 'علّم غيرك', 'Expliquer à un autre'), L('Teach back: write a 4-step explanation a younger student could follow.', 'اكتب شرحاً من ٤ خطوات يستطيع طالب أصغر منك أن يتبعه.', 'Écrivez une explication en 4 étapes pour un plus jeune.')],
  [L('Real-life connection', 'ربط بالحياة', 'Lien avec la vie'), L('Find where [topic] appears at home, in the masjid or in the market. Describe what you saw in 3 sentences.', 'ابحث أين يظهر [الموضوع] في البيت أو المسجد أو السوق، وصف ما رأيته في ٣ جمل.', 'Trouvez [sujet] à la maison, à la mosquée ou au marché.')],
  [L('Reflection 3-2-1', 'تأمّل ٣-٢-١', 'Réflexion 3-2-1'), L('3-2-1: 3 things I learned, 2 questions I have, 1 thing I’ll try.', '٣-٢-١: ٣ أشياء تعلّمتها، سؤالان لديّ، شيء واحد سأجرّبه.', '3-2-1 : 3 choses apprises, 2 questions, 1 chose à essayer.')],
  [L('Creative project', 'مشروع إبداعي', 'Projet créatif'), L('Make a poster, drawing or short video that shows [topic]. Add one sentence that explains it.', 'اصنع ملصقاً أو رسماً أو فيديو قصيراً يوضّح [الموضوع]، وأضف جملة تشرحه.', 'Faites une affiche, un dessin ou une courte vidéo sur [sujet].')]
];
function ideaSelect(target, list, mode) {
  return `<select class="suggest" onchange="pickIdea(this,'${target}','${mode || 'line'}')"><option value="">💡 ${L('Ideas…', 'أفكار…', 'Idées…')}</option>${list.map((x, i) => `<option value="${i}">${esc(Array.isArray(x) ? x[0] : x)}</option>`).join('')}</select>`;
}
const IDEA_LISTS = () => ({ objective: IDEAS.objective, criteria: IDEAS.criteria, support: IDEAS.support, extension: IDEAS.extension, rubric: IDEAS.rubric, activity: ACTIVITIES() });
let ideaListFor = {};
function pickIdea(sel, target, mode) {
  const el = document.getElementById(target), key = sel.dataset.list || ideaListFor[target], list = IDEA_LISTS()[key] || [], x = list[Number(sel.value)];
  sel.value = ''; if (!el || x == null) return;
  const v = Array.isArray(x) ? x[1] : x;
  if (mode === 'replace' || !el.value.trim()) el.value = v; else el.value = el.value.replace(/\s+$/, '') + '\n' + v;
  el.focus();
}
const idea = (target, key, mode) => { ideaListFor[target] = key; return ideaSelect(target, IDEA_LISTS()[key], mode); };

/* ---------- lesson to slides (present in the browser, print to PDF, or download PowerPoint) ---------- */
function lessonSlidesData(l) {
  const c = S.courses.find(x => x.id === l.courseId) || {};
  const steps = E2_STEPS().filter(s => l.e2 && l.e2[s.k]).map((s, i) => ({ kind: 'step', n: i + 1, title: s.n, body: l.e2[s.k] }));
  const notes = [l.diff && l.diff.support ? L('Support', 'الدعم', 'Soutien') + ': ' + l.diff.support : '', l.diff && l.diff.extension ? L('Extension', 'الإثراء', 'Approfondissement') + ': ' + l.diff.extension : ''].filter(Boolean).join('\n');
  const slides = [{ kind: 'title', title: l.title, sub: [c.title, l.unit].filter(Boolean).join(' · '), body: l.objective ? L('Today’s goal', 'هدف اليوم', 'Objectif du jour') + ': ' + l.objective : '' }];
  if ((l.criteria || []).length) slides.push({ kind: 'list', title: L('Success criteria', 'معايير النجاح', 'Critères de réussite'), items: l.criteria });
  steps.forEach(st => slides.push({ ...st, notes: st.title === L('Practice', 'التطبيق', 'Pratiquer') ? notes : '' }));
  const links = String(l.links || '').split('\n').map(x => x.trim()).filter(Boolean).map(x => { const p = x.split('|'); return p.length > 1 ? `${p[0].trim()}: ${p[1].trim()}` : x; });
  if (l.video) links.unshift(L('Video', 'فيديو', 'Vidéo') + ': ' + l.video);
  if (links.length) slides.push({ kind: 'list', title: L('Resources', 'المصادر', 'Ressources'), items: links });
  return { slides, course: c.title || '', teacher: c.teacherName || '' };
}
function presentLesson(id) {
  const l = S_lessons.find(x => x.id === id); if (!l) return;
  const { slides } = lessonSlidesData(l);
  const h = x => esc(String(x || '')).replace(/\n/g, '<br>');
  const html = `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(l.title)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#1b2e20;font-family:system-ui,'Segoe UI',Tahoma,sans-serif}
.s{width:100vw;height:100vh;display:none;align-items:center;justify-content:center;padding:3vh 3vw}.s.on{display:flex}
.c{width:min(96vw,170vh);aspect-ratio:16/9;background:#fff;border-radius:18px;position:relative;overflow:hidden;padding:6% 7%;display:flex;flex-direction:column;justify-content:center}
.c:before{content:'';position:absolute;inset:0 0 auto 0;height:12px;background:linear-gradient(90deg,#2f5a37 0 50%,#fde047 50% 70%,#2f8f5b 70% 85%,#e0705a 85%)}
h1{color:#2f5a37;font-size:clamp(28px,5vw,64px);margin:0 0 .3em}h2{color:#2f5a37;font-size:clamp(22px,3.4vw,46px);margin:0 0 .5em}
.sub{color:#2f8f5b;font-weight:700;font-size:clamp(14px,1.8vw,24px);margin-bottom:1em}.b{color:#22382a;font-size:clamp(16px,2.4vw,34px);line-height:1.45}
.n{display:inline-grid;place-items:center;width:1.6em;height:1.6em;border-radius:50%;background:#2f5a37;color:#fde047;margin-inline-end:.4em}
ul{margin:0;padding-inline-start:1.2em}li{margin:.35em 0}.title{background:#2f5a37}.title h1{color:#fff}.title .b{color:#eef5ef}.title .sub{color:#fde047}
.f{position:absolute;bottom:3%;inset-inline:7%;display:flex;justify-content:space-between;color:#7d9a83;font-size:clamp(10px,1.1vw,15px)}.title .f{color:#a9c9b1}
.nav{position:fixed;bottom:14px;inset-inline-end:18px;color:#a9c9b1;font:13px system-ui}
@media print{@page{size:landscape;margin:0}body{background:#fff}.s{display:flex!important;height:100vh;page-break-after:always;padding:0}.c{width:100vw;border-radius:0}.nav{display:none}}
</style></head><body>${slides.map((sl, i) => `<section class="s${i ? '' : ' on'}"><div class="c${sl.kind === 'title' ? ' title' : ''}" dir="auto">
${sl.kind === 'title' ? `<h1>${h(sl.title)}</h1><div class="sub">${h(sl.sub)}</div><div class="b">${h(sl.body)}</div>`
  : sl.kind === 'step' ? `<h2><span class="n">${sl.n}</span>${h(sl.title)}</h2><div class="b">${h(sl.body)}</div>`
  : `<h2>${h(sl.title)}</h2><ul class="b">${sl.items.map(x => `<li>${h(x)}</li>`).join('')}</ul>`}
<div class="f"><span>Pathways LMS · E²</span><span>${i + 1} / ${slides.length}</span></div></div></section>`).join('')}
<div class="nav">← → ${L('to move · P to print or save as PDF', 'للتنقل · P للطباعة أو الحفظ PDF', 'pour naviguer · P pour imprimer')}</div>
<script>let i=0;const s=[...document.querySelectorAll('.s')];const go=d=>{s[i].classList.remove('on');i=Math.max(0,Math.min(s.length-1,i+d));s[i].classList.add('on')};
addEventListener('keydown',e=>{if(['ArrowRight','PageDown',' '].includes(e.key))go(document.dir==='rtl'?-1:1);if(['ArrowLeft','PageUp'].includes(e.key))go(document.dir==='rtl'?1:-1);if(e.key==='p'||e.key==='P')print();if(e.key==='f')document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen()});
addEventListener('click',e=>go(e.clientX<innerWidth/3?-1:1));<\/script></body></html>`;
  const w = window.open(URL.createObjectURL(new Blob([html], { type: 'text/html' })), '_blank');
  if (!w) notify(L('Allow pop-ups for this site to open the slides.', 'اسمحي بالنوافذ المنبثقة لهذا الموقع لفتح الشرائح.', 'Autorisez les fenêtres pour ouvrir les diapositives.'));
}
async function downloadLessonPptx(id) {
  const l = S_lessons.find(x => x.id === id); if (!l) return;
  notify(L('Preparing your slides…', 'جارٍ تجهيز الشرائح…', 'Préparation des diapositives…'));
  let Pptx; try { Pptx = (await import(new URL('./pptx.js', location.href).href)).default; } catch (e) { console.warn(e); return notify(L('The slides could not be prepared. Try again in a moment.', 'تعذّر تجهيز الشرائح. حاولي مرة أخرى.', 'Impossible de préparer les diapositives.')); }
  const { slides } = lessonSlidesData(l), p = new Pptx(); p.layout = 'LAYOUT_WIDE'; p.title = l.title;
  const rtl = lang === 'ar', bar = sl => { sl.addShape(p.ShapeType.rect, { x: 0, y: 0, w: 6.67, h: 0.12, fill: { color: '1E365F' } }); sl.addShape(p.ShapeType.rect, { x: 6.67, y: 0, w: 2.67, h: 0.12, fill: { color: 'F5C242' } }); sl.addShape(p.ShapeType.rect, { x: 9.33, y: 0, w: 2, h: 0.12, fill: { color: '2F8F5B' } }); sl.addShape(p.ShapeType.rect, { x: 11.33, y: 0, w: 2, h: 0.12, fill: { color: 'E0705A' } }); };
  slides.forEach((d, i) => {
    const sl = p.addSlide(); bar(sl);
    const foot = { x: 0.6, y: 7.0, w: 12.1, h: 0.3, fontSize: 11, color: '8A97AB' };
    if (d.kind === 'title') { sl.background = { color: '1E365F' }; sl.addText(d.title, { x: 0.8, y: 2.0, w: 11.7, h: 1.4, fontSize: 44, bold: true, color: 'FFFFFF', rtlMode: rtl }); sl.addText(d.sub || '', { x: 0.8, y: 3.4, w: 11.7, h: 0.6, fontSize: 20, bold: true, color: 'F5C242', rtlMode: rtl }); sl.addText(d.body || '', { x: 0.8, y: 4.2, w: 11.7, h: 1.6, fontSize: 24, color: 'E7EEF8', rtlMode: rtl, valign: 'top' }); }
    else if (d.kind === 'step') { sl.addText(`${d.n}  ${d.title}`, { x: 0.8, y: 0.6, w: 11.7, h: 1, fontSize: 36, bold: true, color: '1E365F', rtlMode: rtl }); sl.addText(d.body, { x: 0.8, y: 1.8, w: 11.7, h: 4.8, fontSize: 26, color: '1C2738', valign: 'top', rtlMode: rtl }); }
    else { sl.addText(d.title, { x: 0.8, y: 0.6, w: 11.7, h: 1, fontSize: 36, bold: true, color: '1E365F', rtlMode: rtl }); sl.addText(d.items.map(x => ({ text: x, options: { bullet: true, breakLine: true } })), { x: 0.8, y: 1.8, w: 11.7, h: 4.8, fontSize: 24, color: '1C2738', valign: 'top', rtlMode: rtl }); }
    sl.addText(`Pathways LMS · E²    ${i + 1} / ${slides.length}`, d.kind === 'title' ? { ...foot, color: 'B9C6DA' } : foot);
    if (d.notes) sl.addNotes(d.notes);
  });
  await p.writeFile({ fileName: (l.title || 'lesson').replace(/[\\/:*?"<>|]+/g, '').slice(0, 80) + '.pptx' });
}
/* ---------- quiz builder and tailored versions (E² Pillar 2) ---------- */
function quizBuilder(a) {
  const key = (a.id && S_key && S_key.answers) || [], why = (a.id && S_key && S_key.why) || [];
  const qs = (a.questions || []).length ? a.questions : [{ q: '', options: ['', ''] }];
  const add = (k, en, ar, fr) => `<button type="button" class="secondary" onclick="qbAdd('${k}')">+ ${L(en, ar, fr)}</button>`;
  return `<div class="field"><label>${L('Questions', 'الأسئلة', 'Questions')}</label><div id="qb">${qs.map((q, i) => qCard(q, key[i], why[i])).join('')}</div>
  <div class="row" style="flex-wrap:wrap">${add('mc', 'Multiple choice', 'اختيار من متعدد', 'QCM')}${add('tf', 'True or false', 'صح أو خطأ', 'Vrai ou faux')}${add('short', 'Short answer or fill the blank', 'إجابة قصيرة أو أكملي الفراغ', 'Réponse courte ou texte à trous')}${add('match', 'Matching', 'توصيل', 'Association')}${add('order', 'Put in order', 'ترتيب', 'Mettre en ordre')}<button type="button" class="secondary" onclick="openBank()">📚 ${L('From my other quizzes', 'من اختباراتي الأخرى', 'De mes autres quiz')}</button><button type="button" class="secondary" onclick="openAI('quiz')">✨ ${L('Questions with AI', 'أسئلة بالذكاء الاصطناعي', 'Questions avec l’IA')}</button></div><div id="aiBoxquiz"></div>
  <span class="hint">${L('Tick the right answer. For short answers, separate other accepted answers with |, for example Makkah|Mecca. Pathways marks each hand-in from these answers as soon as you or the school admin open the class, and the student then sees the mark and the explanations for what they missed.', 'حدّدي الإجابة الصحيحة. في الإجابة القصيرة افصلي الإجابات المقبولة الأخرى بعلامة |، مثل مكة|مكه. يصحّح Pathways كل تسليم بمجرد أن تفتحي الفصل أنتِ أو إدارة المدرسة، ثم يرى الطالب درجته وشرح ما أخطأ فيه.', 'Cochez la bonne réponse. Pour une réponse courte, séparez les autres réponses acceptées par |. Pathways corrige chaque rendu dès que vous ouvrez le cours.')}</span></div>
  <div class="formgrid">${formSelect(L('Question order', 'ترتيب الأسئلة', 'Ordre des questions'), 'aShuf', ['no', 'yes'], a.shuffle ? 'yes' : 'no', v => v === 'yes' ? L('Different order for each student', 'ترتيب مختلف لكل طالب', 'Ordre différent par élève') : L('Same order for everyone', 'الترتيب نفسه للجميع', 'Même ordre pour tous'))}
  ${formSelect(L('Tries allowed', 'عدد المحاولات', 'Essais permis'), 'aTries', ['1', '2', '3', '5'], String(a.attempts || 1))}
  ${formInput(L('Time limit in minutes (0 = none)', 'الوقت بالدقائق (٠ = بلا حد)', 'Durée en minutes (0 = aucune)'), 'aTime', a.timeLimit || 0, 'number', 'min="0" max="300"')}</div>`;
}
let qbN = 0;
function qCard(q, k, why) {
  const n = ++qbN, kind = Q.kindOf(q);
  const del = `<button type="button" class="tablebtn secondary" aria-label="${L('Remove question', 'حذف السؤال', 'Retirer')}" onclick="this.closest('.qcard').remove()">✕</button>`;
  const whyBox = `<input class="qwhy" placeholder="${L('Why (shown to students who miss it, optional)', 'لماذا (يظهر لمن أخطأ، اختياري)', 'Pourquoi (montré à qui se trompe, facultatif)')}" value="${esc(why || '')}" maxlength="300">`;
  const head = `<div class="row"><span class="pill">${{ mc: L('Choice', 'اختيار', 'Choix'), short: L('Short', 'قصير', 'Court'), match: L('Matching', 'توصيل', 'Association'), order: L('Order', 'ترتيب', 'Ordre') }[kind]}</span><input class="qq grow" placeholder="${L('Question', 'السؤال', 'Question')}" aria-label="${L('Question', 'السؤال', 'Question')}" value="${esc(q.q || '')}" maxlength="500">${del}</div>`;
  let body = '';
  if (kind === 'short') body = `<input class="qa" placeholder="${L('Correct answer (other accepted answers after |)', 'الإجابة الصحيحة (وإجابات مقبولة أخرى بعد |)', 'Bonne réponse (autres après |)')}" value="${esc(k == null ? '' : String(k))}" maxlength="200">`;
  else if (kind === 'mc') body = `<div class="qopts">${(q.options.length ? q.options : ['', '']).map((o, j) => qOpt(n, o, k === j || Number(k) === j && k !== null && k !== '')).join('')}</div><button type="button" class="tablebtn secondary" onclick="qbOpt(this)">+ ${L('Option', 'خيار', 'Option')}</button>`;
  else if (kind === 'match') {
    // shown in the teacher's order: each prompt next to its right answer; students see the answers shuffled
    const ks = String(k ?? '').split(',').map(Number), left = q.left && q.left.length ? q.left : ['', ''];
    const pairs = left.map((l, j) => [l, q.options && ks[j] >= 0 && q.options[ks[j]] !== undefined ? q.options[ks[j]] : '']);
    body = `<div class="qpairs">${pairs.map(([l, r]) => qPair(l, r)).join('')}</div><button type="button" class="tablebtn secondary" onclick="qbPair(this)">+ ${L('Pair', 'زوج', 'Paire')}</button>`;
  } else {
    const ks = String(k ?? '').split(',').filter(x => x !== '').map(Number), items = ks.length && q.options ? ks.map(i => q.options[i] ?? '') : (q.options && q.options.length ? q.options : ['', '', '']);
    body = `<p class="hint">${L('Type the items in the right order. Students see them mixed up.', 'اكتبي العناصر بالترتيب الصحيح، وسيراها الطلاب مختلطة.', 'Tapez les éléments dans le bon ordre ; les élèves les verront mélangés.')}</p><div class="qitems">${items.map(x => qItem(x)).join('')}</div><button type="button" class="tablebtn secondary" onclick="qbItem(this)">+ ${L('Item', 'عنصر', 'Élément')}</button>`;
  }
  return `<div class="qcard" data-n="${n}" data-kind="${kind}">${head}${body}${whyBox}</div>`;
}
const qOpt = (n, o, on) => `<label class="qopt"><input type="radio" name="qc${n}" ${on ? 'checked' : ''} aria-label="${L('Right answer', 'الإجابة الصحيحة', 'Bonne réponse')}"><input class="qo" value="${esc(o || '')}" maxlength="200" placeholder="${L('Option', 'خيار', 'Option')}" aria-label="${L('Option', 'خيار', 'Option')}"></label>`;
const qPair = (l, r) => `<div class="formgrid qpair"><input class="ql" value="${esc(l || '')}" maxlength="200" placeholder="${L('Prompt', 'العبارة', 'Élément')}" aria-label="${L('Prompt', 'العبارة', 'Élément')}"><input class="qr" value="${esc(r || '')}" maxlength="200" placeholder="${L('Its match', 'ما يقابلها', 'Sa réponse')}" aria-label="${L('Its match', 'ما يقابلها', 'Sa réponse')}"></div>`;
const qItem = x => `<input class="qi" value="${esc(x || '')}" maxlength="200" placeholder="${L('Item', 'عنصر', 'Élément')}" aria-label="${L('Item', 'عنصر', 'Élément')}" style="display:block;margin:4px 0">`;
function qbAdd(kind) {
  const el = document.getElementById('qb'); if (!el) return;
  const q = kind === 'short' ? { q: '', options: [] } : kind === 'tf' ? { q: '', options: [L('True', 'صح', 'Vrai'), L('False', 'خطأ', 'Faux')] }
    : kind === 'match' ? { q: L('Match each one', 'صِلي كل عبارة بما يناسبها', 'Associez'), kind: 'match', left: ['', '', ''], options: [] }
    : kind === 'order' ? { q: L('Put these in order', 'رتّبي هذه العناصر', 'Mettez dans l’ordre'), kind: 'order', options: ['', '', ''] } : { q: '', options: ['', '', ''] };
  el.insertAdjacentHTML('beforeend', qCard(q));
}
function qbOpt(btn) { const card = btn.closest('.qcard'), box = card.querySelector('.qopts'); if (box.children.length < 8) box.insertAdjacentHTML('beforeend', qOpt(card.dataset.n, '', false)); }
function qbPair(btn) { const box = btn.closest('.qcard').querySelector('.qpairs'); if (box.children.length < 10) box.insertAdjacentHTML('beforeend', qPair('', '')); }
function qbItem(btn) { const box = btn.closest('.qcard').querySelector('.qitems'); if (box.children.length < 10) box.insertAdjacentHTML('beforeend', qItem('')); }
function readQuizBuilder() {
  const questions = [], key = [], why = [];
  document.querySelectorAll('#qb .qcard').forEach(card => {
    const q = card.querySelector('.qq').value.trim(); if (!q) return;
    const w = ((card.querySelector('.qwhy') || {}).value || '').trim().slice(0, 300), kind = card.dataset.kind;
    if (kind === 'short') { questions.push({ q: q.slice(0, 500), options: [] }); key.push(card.querySelector('.qa').value.trim().slice(0, 200)); why.push(w); return; }
    if (kind === 'match') {
      const pairs = [...card.querySelectorAll('.qpair')].map(r => [r.querySelector('.ql').value.trim(), r.querySelector('.qr').value.trim()]).filter(p => p[0] && p[1]).slice(0, 10);
      if (pairs.length < 2) { questions.push({ q, options: [] }); key.push(null); why.push(w); return; }
      const ord = Q.order(pairs.length, q + pairs.length); // answers stored mixed up, so the order gives nothing away
      const opts = ord.map(i => pairs[i][1].slice(0, 200));
      questions.push({ q: q.slice(0, 500), kind: 'match', left: pairs.map(p => p[0].slice(0, 200)), options: opts });
      key.push(pairs.map((_, j) => ord.indexOf(j)).join(',')); why.push(w); return;
    }
    if (kind === 'order') {
      const items = [...card.querySelectorAll('.qi')].map(x => x.value.trim()).filter(Boolean).slice(0, 10);
      if (items.length < 2) { questions.push({ q, options: [] }); key.push(null); why.push(w); return; }
      const ord = Q.order(items.length, q + items.length);
      questions.push({ q: q.slice(0, 500), kind: 'order', options: ord.map(i => items[i].slice(0, 200)) });
      key.push(items.map((_, j) => ord.indexOf(j)).join(',')); why.push(w); return;
    }
    const rows = [...card.querySelectorAll('.qopt')].map(r => ({ o: r.querySelector('.qo').value.trim(), on: r.querySelector('input[type=radio]').checked })).filter(r => r.o);
    questions.push({ q: q.slice(0, 500), options: rows.map(r => r.o.slice(0, 200)) }); const k = rows.findIndex(r => r.on); key.push(k < 0 ? null : k); why.push(w);
  });
  return { questions, key, why };
}
// Question bank: reuse questions (with their answers) from this teacher's other quizzes.
async function openBank() {
  const quizzes = S.assignments.filter(x => x.type === 'quiz' && x.id !== editingAssign && (x.questions || []).length);
  if (!quizzes.length) return notify(L('Your other quizzes in this course will show here.', 'ستظهر هنا اختباراتك الأخرى في هذا المقرر.', 'Vos autres quiz de ce cours apparaîtront ici.'));
  const box = document.getElementById('aiBoxquiz'); if (!box) return;
  box.innerHTML = `<div class="panel"><b>${L('Tick the questions to copy', 'اختاري الأسئلة لنسخها', 'Cochez les questions à copier')}</b>${quizzes.map(a => `<details><summary>${esc(a.title)} (${a.questions.length})</summary>${a.questions.map((q, i) => `<label class="opt"><input type="checkbox" class="bankq" data-a="${esc(a.id)}" data-i="${i}"> ${esc(String(q.q).slice(0, 140))}</label>`).join('')}</details>`).join('')}<button type="button" onclick="useBank()">${L('Copy into this quiz', 'انسخيها إلى هذا الاختبار', 'Copier dans ce quiz')}</button></div>`;
}
async function useBank() {
  const picks = [...document.querySelectorAll('.bankq:checked')].map(x => [x.dataset.a, Number(x.dataset.i)]);
  const qb = document.getElementById('qb'); if (!qb || !picks.length) return;
  const empty = [...qb.querySelectorAll('.qcard')].find(cd => !cd.querySelector('.qq').value.trim()); if (empty) empty.remove();
  for (const [aid, i] of picks) {
    const a = S.assignments.find(x => x.id === aid), k = await quizKey(aid);
    qb.insertAdjacentHTML('beforeend', qCard(a.questions[i], k && k.answers ? k.answers[i] : null, k && k.why ? k.why[i] : ''));
  }
  const box = document.getElementById('aiBoxquiz'); if (box) box.innerHTML = '';
}
function tailoredFields(a) {
  const v = a.versions || {};
  return `<div class="e2edit"><div class="e2title">${L('Tailored versions (E² Pillar 2, optional)', 'نسخ مُكيَّفة (الركيزة ٢ في E²، اختياري)', 'Versions adaptées (pilier 2, facultatif)')}</div>
  <p class="hint">${L('Pick a skill above. Students at Starting or Developing on it see the support version, students at Excelling see the extension, and everyone else sees the main instructions. Students only see their own version. Every version is marked out of the same points on the same main rubric, so each student’s percentage counts the same. When you mark, tick whether a student met their version’s own extra goal: it shows in Skills and on reports, never in the mark.', 'اختاري مهارة في الأعلى. يرى الطلاب في مستوى «بداية» أو «في تقدّم» نسخة الدعم، ويرى المتميزون نسخة الإثراء، ويرى الباقون التعليمات الأساسية. لا يرى الطالب إلا نسخته. تُقيَّم كل النسخ من الدرجة نفسها وبسلّم التقدير نفسه، فتتساوى نسب الطلاب في سجل الدرجات.', 'Choisissez une compétence. Chaque élève ne voit que sa version.')}</p>
  <div class="formgrid"><div class="field"><label for="aSupport">${L('Support version', 'نسخة الدعم', 'Version soutien')}</label>${idea('aSupport', 'support')}<textarea id="aSupport" placeholder="${L('e.g. Recite the first verse only, with the colour chart', 'مثال: اقرأ الآية الأولى فقط مع لوحة الألوان', 'ex. Le premier verset seulement')}">${esc(v.support || '')}</textarea></div>
  <div class="field"><label for="aExtend">${L('Extension version', 'نسخة الإثراء', 'Version approfondissement')}</label>${idea('aExtend', 'extension')}<textarea id="aExtend" placeholder="${L('e.g. Find two more examples in Juz Amma and explain them', 'مثال: ابحث عن مثالين آخرين في جزء عمّ واشرحهما', 'ex. Trouvez deux autres exemples')}">${esc(v.extension || '')}</textarea></div></div></div>`;
}
// Which version a student gets, from their own level on the assignment's skill.
function versionFor(a, assigns, subs) {
  const v = a.versions || {}; if (!a.skill || (!v.support && !v.extension)) return 'core';
  const sk = skillLevels(assigns, subs)[a.skill]; if (!sk) return 'core';
  return sk.level <= 2 && v.support ? 'support' : sk.level >= 4 && v.extension ? 'extension' : 'core';
}
function myInstructions(a) { const k = versionFor(a, S.assignments, S.subs), v = a.versions || {}; return k === 'core' ? a.instructions : v[k]; }
function versionsView(a) {
  const v = a.versions || {};
  if (!v.support && !v.extension) return a.instructions ? `<p>${esc(a.instructions).replace(/\n/g, '<br>')}</p>` : '';
  const box = (k, n, txt) => txt ? `<div class="vbox v-${k}"><b>${n}</b><div>${esc(txt).replace(/\n/g, '<br>')}</div></div>` : '';
  return `<div class="vgrid">${box('support', L('Support', 'الدعم', 'Soutien'), v.support)}${box('core', L('Main', 'الأساسية', 'Principale'), a.instructions)}${box('extension', L('Extension', 'الإثراء', 'Approfondissement'), v.extension)}</div>`;
}
/* ---------- E² teaching depth: skills, rubrics, success criteria, reports ---------- */
const lines = (v, n, len) => String(v || '').split('\n').map(x => x.trim()).filter(Boolean).slice(0, n).map(x => x.slice(0, len));
const courseSkills = c => (c && Array.isArray(c.skills)) ? c.skills : [];
const LEVERS = () => [['curiosity', L('Curiosity', 'الفضول', 'Curiosité')], ['participation', L('Active participation', 'المشاركة النشطة', 'Participation active')], ['purpose', L('Purpose', 'الغاية', 'Sens')], ['feedback', L('Feedback', 'التغذية الراجعة', 'Rétroaction')], ['gamification', L('Gamification', 'التلعيب', 'Ludification')], ['routine', L('Routine & novelty', 'الروتين والتجديد', 'Routine et nouveauté')]];
// Four rubric and skill levels. The names can be changed here in one place.
const LEVELS = () => [L('Starting', 'بداية', 'Débutant'), L('Developing', 'في تقدّم', 'En progrès'), L('Secure', 'متمكّن', 'Acquis'), L('Excelling', 'متميّز', 'Expert')];
const lvPill = n => `<span class="lv lv${n}">${n} · ${LEVELS()[n - 1]}</span>`;
const critKey = (lid, i) => `roots-crit-${uid()}-${lid}-${i}`;
function critDone(lid, i) { try { return localStorage.getItem(critKey(lid, i)) === '1'; } catch (e) { return false; } }
function critTick(lid, i, on) { try { on ? localStorage.setItem(critKey(lid, i), '1') : localStorage.removeItem(critKey(lid, i)); } catch (e) {} }
function assignSkillFields(a, quiz) {
  const c = S.courses.find(x => x.id === openCourse), skills = courseSkills(c);
  const pick = skills.length ? formSelect(L('Skill this work shows (optional)', 'المهارة التي يظهرها هذا العمل (اختياري)', 'Compétence évaluée (facultatif)'), 'aSkill', ['', ...skills], a.skill || '', v => v || '—')
    : `<input type="hidden" id="aSkill" value="${esc(a.skill || '')}"><p class="hint">${L('Add skills to the course to track progress per skill.', 'أضيفي مهارات للمقرر لمتابعة التقدّم في كل مهارة.', 'Ajoutez des compétences au cours pour les suivre.')}</p>`;
  if (quiz) return pick;
  return pick + `<div class="field"><label for="aRubric">${L('Rubric — one row per line: what you look for | skill (optional)', 'سلّم التقدير — بند في كل سطر: ما الذي تبحثين عنه | المهارة (اختياري)', 'Grille — une ligne par critère : critère | compétence')}</label>${idea('aRubric', 'rubric')}<textarea id="aRubric" placeholder="${L('Reads every letter from its correct place | Tajweed rules\nExplains the meaning in own words', 'ينطق كل حرف من مخرجه | أحكام التجويد\nيشرح المعنى بكلماته', 'Prononce chaque lettre correctement | Tajwid\nExplique le sens')}">${esc((a.rubric || []).map(r => r.c + (r.skill ? ' | ' + r.skill : '')).join('\n'))}</textarea><span class="hint">${L('Each row is marked on 4 levels', 'يُقيَّم كل بند على ٤ مستويات', 'Chaque critère sur 4 niveaux')}: ${LEVELS().join(' · ')}. ${L('The mark is worked out from the levels.', 'تُحسب الدرجة من المستويات.', 'La note est calculée.')}</span></div>`;
}
function parseRubric(v) { return lines(v, 8, 240).map(x => { const [c, sk] = x.split('|'); return { c: c.trim().slice(0, 200), skill: (sk || '').trim().slice(0, 80) }; }).filter(r => r.c); }
function rubricPicker(a, sidu, sub) {
  const cur = (sub && sub.rubric) || {};
  return `<div class="rubricpick">${a.rubric.map((r, i) => `<label>${esc(r.c)}<select id="rb_${esc(sidu)}_${i}" onchange="rubricScore('${esc(a.id)}','${esc(sidu)}')"><option value="">—</option>${[1, 2, 3, 4].map(n => `<option value="${n}" ${Number(cur[i]) === n ? 'selected' : ''}>${n} · ${LEVELS()[n - 1]}</option>`).join('')}</select></label>`).join('')}</div>`;
}
function rubricScore(aid, sidu) {
  const a = S.assignments.find(x => x.id === aid); if (!a) return;
  const lv = a.rubric.map((r, i) => Number(val(`rb_${sidu}_${i}`)) || 0);
  if (lv.some(x => !x)) return;
  const el = document.getElementById('sc_' + sidu); if (el) el.value = Math.round(lv.reduce((x, y) => x + y, 0) / (4 * lv.length) * (a.points || 0));
}
function rubricView(a, sub) {
  if (!(a.rubric || []).length) return '';
  const got = (sub && sub.status === 'marked' && sub.rubric) || {};
  return `<div class="panel" style="margin:10px 0"><h3>${L('How this work is marked', 'كيف يُقيَّم هذا العمل', 'Comment ce travail est noté')}</h3><div class="scroll"><table><tbody>${a.rubric.map((r, i) => `<tr><td>${esc(r.c)}${r.skill ? `<div class="hint">${esc(r.skill)}</div>` : ''}</td><td>${got[i] ? lvPill(Number(got[i])) : `<span class="hint">${LEVELS().join(' · ')}</span>`}</td></tr>`).join('')}</tbody></table></div></div>`;
}
// Each skill's level is the average of the levels from rubric rows and tagged quizzes and tasks.
function skillLevels(assigns, subs) {
  const out = {}, add = (k, lv) => { if (!k) return; (out[k] = out[k] || { sum: 0, n: 0, list: [] }); out[k].sum += lv; out[k].n++; out[k].list.push(lv); };
  subs.filter(x => x.status === 'marked').forEach(x => {
    const a = assigns.find(y => y.id === x.assignmentId); if (!a) return;
    if ((a.rubric || []).length && x.rubric) a.rubric.forEach((r, i) => { const lv = Number(x.rubric[i]); if (lv >= 1 && lv <= 4) add(r.skill || a.skill, lv); });
    else if (a.skill && a.points) { const p = (Number(x.score) || 0) / a.points; add(a.skill, p >= 0.85 ? 4 : p >= 0.65 ? 3 : p >= 0.4 ? 2 : 1); }
  });
  Object.values(out).forEach(v => { v.level = Math.max(1, Math.min(4, Math.round(v.sum / v.n))); const l = v.list.slice(-3); v.trend = l.length > 1 ? Math.sign(l[l.length - 1] - l[0]) : 0; });
  return out;
}
function skillsPanel(assigns, subs, courses) {
  const sk = skillLevels(assigns, subs), names = Object.keys(sk);
  if (!names.length) return '';
  return `<div class="panel" style="margin-bottom:14px"><h2>🌱 ${L('Skills', 'المهارات', 'Compétences')}</h2>${names.map(k => `<div class="skillrow"><span>${esc(k)}</span><span class="skillbar"><i class="lv${sk[k].level}" style="width:${sk[k].level * 25}%"></i></span>${lvPill(sk[k].level)}<span class="hint">${sk[k].trend > 0 ? '↗' : sk[k].trend < 0 ? '↘' : ''} ${sk[k].n} ${L('pieces of work', 'أعمال', 'travaux')}</span></div>`).join('')}</div>`;
}
let reportFor = null;
function openReport(id) { reportFor = id; page = 'report'; render(); window.scrollTo(0, 0); }
function reportData(id) {
  if (isParent()) return { k: S.kids[id], as: S.kidAssign[id] || [], subs: S.kidSubs[id] || [], att: S.kidAtt[id] || [], cs: S.kidCourses[id] || [] };
  if (isStudent()) return { k: me, as: S.assignments, subs: S.subs, att: S.attendance, cs: S.courses };
  const k = (S.students || []).find(x => x.id === id) || (S.users || []).find(x => x.id === id);
  const cs = S.courses.filter(c => k && c.grade === k.grade && c.class === k.class && (isAdmin() || teachesCourse(c, true)));
  return { k, as: S.assignments.filter(a => cs.find(c => c.id === a.courseId)), subs: S.subs.filter(x => x.studentId === id), att: null, cs };
}
function reportPage() {
  const r = reportData(reportFor); if (!r.k) return `<div class="panel empty">—</div>`;
  const sk = skillLevels(r.as, r.subs), names = Object.keys(sk);
  const strong = names.filter(k => sk[k].level >= 3), next = names.filter(k => sk[k].level <= 2);
  const perCourse = courseResults(r.cs, r.as, r.subs).map(({ c, r: x }) => `<tr><td>${esc(c.title)}</td><td>${x.marked}/${r.as.filter(a => a.courseId === c.id && a.published !== false).length}${x.excused ? ` · ${x.excused} ${L('excused', 'معذور', 'excusé')}` : ''}</td><td><b>${x.pct === null ? '—' : x.pct + '%'}</b>${x.extra ? ' ✱' : ''}</td></tr>`).join('');
  const present = r.att ? r.att.filter(a => a.status === 'present' || a.status === 'late').length : 0;
  return `<div class="report"><div class="row space no-print"><button class="secondary" onclick="go('${isParent() ? 'children' : isStudent() ? 'progress' : 'gradebook'}')">← ${L('Back', 'رجوع', 'Retour')}</button><button onclick="window.print()">🖨 ${L('Print or save as PDF', 'طباعة أو حفظ PDF', 'Imprimer ou PDF')}</button></div>
  <div class="reporthead"><img src="icons/roots-sprout.svg" width="44" height="44" alt=""><div><h1>${L('Progress report', 'تقرير التقدّم', 'Bulletin de progrès')}</h1><div>${esc(r.k.name || '')} · ${esc(r.k.grade || '')} ${esc(r.k.class || '')} · ${esc(school ? school.name : '')}</div><div class="hint">${fmtDate(today())} · ${fullYear ? L('Whole year', 'السنة كاملة', 'Année entière') : L('Last 30 days', 'آخر ٣٠ يوماً', '30 derniers jours')}</div></div></div>
  ${histNote()}
  <div class="cards">${r.att ? `<div class="card"><div class="metric">${r.att.length ? pct(present, r.att.length) + '%' : '—'}</div><div class="muted">${navLabel('attendance')}</div></div>` : ''}<div class="card"><div class="metric">${r.subs.filter(x => x.status !== 'excused' && (x.submittedOn || x.text || x.link || x.answers)).length}/${r.as.filter(a => a.published !== false).length}</div><div class="muted">${L('Work submitted', 'أعمال مُسلَّمة', 'Travaux rendus')}</div></div></div>
  <div class="panel"><h2>${navLabel('courses')}</h2><table><thead><tr><th>${navLabel('courses')}</th><th>${L('Marked', 'مُصحَّح', 'Corrigés')}</th><th>${L('Average', 'المتوسط', 'Moyenne')}</th></tr></thead><tbody>${perCourse || '<tr><td colspan="3">—</td></tr>'}</tbody></table>${perCourse.includes(' ✱') ? `<p class="hint">✱ ${L('includes extra marks the school allowed as an exception', 'يشمل درجات إضافية سمحت بها المدرسة استثناءً', 'comprend des points en plus accordés par exception')}</p>` : ''}</div>
  ${names.length ? `<div class="panel"><h2>🌱 ${L('Skills', 'المهارات', 'Compétences')}</h2>${names.map(k => `<div class="skillrow"><span>${esc(k)}</span><span class="skillbar"><i class="lv${sk[k].level}" style="width:${sk[k].level * 25}%"></i></span>${lvPill(sk[k].level)}</div>`).join('')}</div>
  <div class="formgrid"><div class="panel"><h3>${L('Going well', 'ما يسير جيداً', 'Points forts')}</h3>${strong.map(k => `<div>✓ ${esc(k)}</div>`).join('') || '<div class="hint">—</div>'}</div><div class="panel"><h3>${L('Next steps', 'الخطوات القادمة', 'Prochaines étapes')}</h3>${next.map(k => `<div>→ ${L('Keep practising', 'مواصلة التدريب على', 'Continuer à pratiquer')}: ${esc(k)}</div>`).join('') || '<div class="hint">—</div>'}</div></div>` : ''}
  <p class="hint">${L('Every student has the right to understand. Struggle is a signal, not a verdict.', 'لكل طالب الحق في أن يفهم. التعثّر إشارة وليس حُكماً.', 'Chaque élève a le droit de comprendre. La difficulté est un signal, pas un verdict.')} · Pathways LMS · E²</p></div>`;
}
let gbView = 'marks';
function setGbView(v) { gbView = v; render(); }
function gradebookSkills(c) {
  const roster = rosterFor(c.grade, c.class), skills = courseSkills(c);
  const as = S.assignments.filter(a => a.courseId === c.id);
  if (!skills.length) return `<div class="panel empty">${L('Add skills to this course (Edit course) and tag quizzes or rubric rows with them.', 'أضيفي مهارات لهذا المقرر (تعديل المقرر) واربطي بها الاختبارات أو بنود سلّم التقدير.', 'Ajoutez des compétences au cours (Modifier) et liez-les aux quiz ou grilles.')}</div>`;
  const per = Object.fromEntries(roster.map(st => [st.id, skillLevels(as, S.subs.filter(x => x.studentId === st.id))]));
  const support = skills.map(k => ({ k, who: roster.filter(st => per[st.id][k] && per[st.id][k].level <= 2) })).filter(x => x.who.length);
  return `<div class="panel scroll"><table class="grid"><thead><tr><th>${t('name')}</th>${skills.map(k => `<th>${esc(k)}</th>`).join('')}<th title="${esc(L('Support or extension extra goals met (not part of the mark)', 'الأهداف الإضافية المتحققة في نسختي الدعم والإثراء (ليست جزءاً من الدرجة)', 'Objectifs en plus atteints (hors note)'))}">⭐</th><th class="no-print"></th></tr></thead><tbody>${roster.map(st => `<tr><td><strong>${esc(st.name)}</strong></td>${skills.map(k => `<td>${per[st.id][k] ? lvPill(per[st.id][k].level) : '·'}</td>`).join('')}<td>${S.subs.filter(x => x.studentId === st.id && x.extraGoal === true && as.find(a => a.id === x.assignmentId)).length || '·'}</td><td class="no-print"><button class="tablebtn secondary" onclick="openReport('${esc(st.id)}')">${L('Report', 'تقرير', 'Bulletin')}</button></td></tr>`).join('')}</tbody></table></div>
  <div class="panel" style="margin-top:12px"><h2>${L('Who needs support (Pillar 2)', 'من يحتاج دعماً (الركيزة ٢)', 'Qui a besoin de soutien (pilier 2)')}</h2><p class="hint">${L('Struggle is a signal, not a verdict. Students at Starting or Developing on a skill, so you can group them for support.', 'التعثّر إشارة وليس حُكماً. الطلاب في مستوى «بداية» أو «في تقدّم» في مهارة، لتجمعيهم للدعم.', 'La difficulté est un signal, pas un verdict.')}</p>${support.map(x => `<div class="item"><strong>${esc(x.k)}</strong><div class="hint">${x.who.map(st => esc(st.name)).join(', ')}</div></div>`).join('') || `<div class="hint">${L('Nobody below Secure yet.', 'لا أحد دون مستوى «متمكّن» حتى الآن.', 'Personne sous Acquis.')}</div>`}</div>`;
}
function progressTable(assigns, subs, courses) {
  const rows = assigns.slice().sort((a, b) => String(b.due || '').localeCompare(String(a.due || ''))).map(a => {
    const sub = subs.find(x => x.assignmentId === a.id), c = courses.find(x => x.id === a.courseId) || {};
    return `<tr><td>${esc(c.title || '—')}</td><td>${esc(a.title)}</td><td>${fmtDate(a.due)}</td><td>${subStatus(a, sub)}</td><td>${sub && sub.feedback ? esc(sub.feedback) : ''}</td></tr>`;
  }).join('');
  return `<div class="scroll"><table><thead><tr><th>${navLabel('courses')}</th><th>${t('title')}</th><th>${t('due')}</th><th>${t('status')}</th><th>${L('Feedback', 'ملاحظات', 'Commentaire')}</th></tr></thead><tbody>${rows || `<tr><td colspan="5" class="empty">—</td></tr>`}</tbody></table></div>`;
}
// Each course's percentage under the school's grading rules (see grading.js).
function courseResults(courses, assigns, subs) {
  const asOf = today();
  return courses.map(c => ({ c, r: G.courseResult(assigns.filter(a => a.courseId === c.id), subs, { asOf, weights: G.weightsFor(c, school) }) }));
}
function summaryCards(assigns, subs, att, courses) {
  const res = courseResults(courses || [], assigns, subs), avg = G.averageOf(res.map(x => x.r));
  const missing = res.reduce((n, x) => n + x.r.missing, 0);
  const handed = subs.filter(x => x.status !== 'excused' && (x.submittedOn || x.text || x.link || x.answers)).length;
  const present = att.filter(a => a.status === 'present' || a.status === 'late').length;
  return `<div class="cards"><div class="card"><div class="metric">${avg === null ? '—' : avg + '%'}</div><div class="muted">${L('Average mark', 'متوسط الدرجات', 'Moyenne')}</div></div>
  <div class="card"><div class="metric">${handed}/${assigns.length}</div><div class="muted">${L('Work submitted', 'أعمال مُسلَّمة', 'Travaux rendus')}</div></div>
  <div class="card"><div class="metric">${missing}</div><div class="muted">${L('Missing', 'لم يُسلَّم', 'Manquants')}</div></div>
  <div class="card"><div class="metric">${att.length ? pct(present, att.length) + '%' : '—'}</div><div class="muted">${navLabel('attendance')} · ${fullYear ? L('this year', 'هذا العام', 'cette année') : L('last 7 days', 'آخر ٧ أيام', '7 derniers jours')}</div></div></div>`;
}
function comingUp(assigns, subs, courses) {
  const now = today();
  const items = assigns.filter(a => !a.live && a.due && a.due >= now && !subs.find(s => s.assignmentId === a.id)).sort((a, b) => String(a.due).localeCompare(String(b.due))).slice(0, 8);
  if (!items.length) return '';
  return `<div class="panel" style="margin-bottom:14px"><h2>📅 ${L('Coming up', 'المواعيد القادمة', 'À venir')}</h2>${items.map(a => { const c = courses.find(x => x.id === a.courseId) || {}; return `<div class="item"><div class="row space"><strong>${esc(a.title)}</strong><span class="pill gold">${fmtDate(a.due)}</span></div><div class="hint">${esc(c.title || '')}</div></div>`; }).join('')}</div>`;
}
function progressPage() {
  return viewTitle(navLabel('progress'), `${esc(me.grade)} · ${esc(me.class)}`)
    + histNote() + summaryCards(S.assignments, S.subs, S.attendance, S.courses) + rollPanel(uid()) + skillsPanel(S.assignments, S.subs, S.courses) + comingUp(S.assignments, S.subs, S.courses) + `<div class="panel">${progressTable(S.assignments, S.subs, S.courses)}</div>` + certificateButtons(S.assignments, S.subs, S.courses, uid())
    + `<p class="no-print"><button class="secondary" onclick="openReport('${esc(uid())}')">🖨 ${L('Progress report', 'تقرير التقدّم', 'Bulletin')}</button></p>`
    + (me.studentCode ? `<div class="notice">${L('Your parent can follow your progress with this code', 'يمكن لولي أمرك متابعة تقدّمك بهذا الكود', 'Votre parent peut suivre vos progrès avec ce code')}: <b class="code">${esc(me.studentCode)}</b></div>` : '');
}
function childrenPage() {
  const kids = (me.children || []).map(id => S.kids[id]).filter(Boolean);
  const linkBox = `<div class="panel"><h2>${L('Link my child', 'ربط حساب طفلي', 'Lier mon enfant')}</h2><p class="hint">${L('Your child finds their code under “My progress” in their own account.', 'يجد طفلك الكود في صفحة «تقدّمي» في حسابه.', 'Votre enfant trouve son code dans « Mes progrès ».')}</p>
  <div class="row"><input id="kidCode" placeholder="${L('Student code', 'كود الطالب', "Code de l'élève")}" maxlength="8" style="max-width:200px;text-transform:uppercase;letter-spacing:3px"><button onclick="linkChild()">${L('Link', 'ربط', 'Lier')}</button></div></div>`;
  return viewTitle(navLabel('children'), esc(school ? school.name : ''))
    + (kids.length ? histNote() : '') + kids.map(k => {
      const as = S.kidAssign[k.id] || [], subs = S.kidSubs[k.id] || [], att = S.kidAtt[k.id] || [], cs = S.kidCourses[k.id] || [];
      return `<div class="panel" style="margin-bottom:16px"><div class="row space"><h2>${esc(k.name)} <span class="hint">${esc(k.grade)} · ${esc(k.class)}</span></h2><button class="secondary no-print" onclick="openReport('${esc(k.id)}')">🖨 ${L('Progress report', 'تقرير التقدّم', 'Bulletin')}</button></div>${consentPanel(k)}${summaryCards(as, subs, att, cs)}${rollPanel(k.id)}${skillsPanel(as, subs, cs)}${certificateButtons(as, subs, cs, k.id)}${comingUp(as, subs, cs)}${progressTable(as, subs, cs)}</div>`;
    }).join('') + linkBox;
}
async function linkChild() {
  const code = val('kidCode').toUpperCase().replace(/[^A-Z0-9]/g, '');
  try {
    const s = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'studentCodes', code));
    if (!s.exists()) return notify(L('No student found with this code.', 'لا يوجد طالب بهذا الكود.', 'Aucun élève avec ce code.'));
    const kids = [...new Set([...(me.children || []), s.data().uid])].slice(0, 6);
    await F.updateDoc(F.doc(fb.fs, 'users', uid()), { children: kids });
    me = { ...me, children: kids }; subKey = ''; startData(); render();
    notify(L('Linked ✓', 'تم الربط ✓', 'Lié ✓') + ' — ' + s.data().name);
  } catch (e) { notify(t('writeErr')); }
}

/* ---------- start ---------- */
/* ---------- timetable and live classes (free plan: video runs on a free Jitsi room or the school's own Meet/Zoom link) ---------- */
let ttWeek = 0, ttEdit = null, ttMode = 'online', ttRepeat = 'weekly';
const DAY_KEYS = [0, 1, 2, 3, 4, 5, 6];
const ttLabel = () => L('Timetable', 'الجدول', 'Emploi du temps');
const dayName = (i, len = 'long') => new Date(2026, 0, 4 + i).toLocaleDateString(lang, { weekday: len }); // Jan 4 2026 is a Sunday
const ttAll = () => {
  if (isParent()) { const seen = new Set(); return Object.values(S.kidTT || {}).flat().filter(x => !seen.has(x.id) && seen.add(x.id)); }
  if (isStudent()) return S.timetable || [];
  if (isTeacher()) { const mine = new Set(myCourses().map(c => c.id)); return (S.timetable || []).filter(x => mine.has(x.courseId) || x.teacherId === uid()); }
  return filtered(S.timetable || []);
};
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const localToday = () => ymd(new Date());
function slotsOn(dateStr) {
  const wd = new Date(dateStr + 'T12:00:00').getDay();
  return ttAll().filter(x => x.repeat === 'once' ? x.date === dateStr
    : (x.days || []).includes(wd) && (!x.from || x.from <= dateStr) && (!x.until || dateStr <= x.until))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}
function slotTimes(x, dateStr) { const s = new Date(dateStr + 'T' + (x.start || '08:00') + ':00'); return { s, e: new Date(s.getTime() + (Number(x.minutes) || 45) * 6e4) }; }
function slotState(x, dateStr) {
  const { s, e } = slotTimes(x, dateStr), n = Date.now();
  if (n > e.getTime()) return 'over';
  if (n >= s.getTime()) return 'live';
  if (s.getTime() - n <= 15 * 6e4) return 'soon';
  return 'later';
}
const fmtTime = (hhmm) => { const [h, m] = String(hhmm || '00:00').split(':').map(Number); return new Date(2026, 0, 1, h, m).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }); };
const ttCourse = x => (isParent() ? Object.values(S.kidCourses).flat() : S.courses).find(c => c.id === x.courseId) || {};
const ttTitle = x => x.title || ttCourse(x).title || L('Class', 'حصة', 'Cours');
function liveNow() {
  const d = localToday();
  return slotsOn(d).map(x => ({ x, d, st: slotState(x, d) })).filter(o => o.st === 'live' || o.st === 'soon');
}
function liveBanner() {
  const l = liveNow(); if (!l.length) return '';
  return l.map(({ x, d, st }) => `<div class="livebar ${st}"><div><b>${st === 'live' ? '🔴 ' + L('Live now', 'مباشر الآن', 'En direct') : '⏰ ' + L('Starting soon', 'تبدأ قريباً', 'Bientôt')}: ${esc(ttTitle(x))}</b><div class="hint">${fmtTime(x.start)} · ${esc(x.grade)} ${esc(x.class)} · ${esc(x.teacherName || '')}${x.mode === 'room' && x.room ? ' · ' + esc(x.room) : ''}</div>${x.mode !== 'room' && isJitsi(x.link) ? `<div class="hint">${canTeach() ? jitsiTeacherNote() : jitsiStudentNote()}</div>` : ''}</div>${joinButton(x, d, st)}</div>`).join('');
}
function joinButton(x, d, st) {
  if (x.mode === 'room') return `<span class="pill">🏫 ${esc(x.room || L('In school', 'في المدرسة', 'En classe'))}</span>`;
  if (!x.link) return '';
  if (st === 'live' || st === 'soon') return `<button class="joinbtn" onclick="joinLive('${esc(x.id)}','${d}')">▶ ${canTeach() ? L('Start class', 'ابدئي الحصة', 'Démarrer') : L('Join class', 'ادخل الحصة', 'Rejoindre')}</button>`;
  if (st === 'over') return `<span class="hint">${L('Finished', 'انتهت', 'Terminé')}</span>`;
  return `<span class="hint">${L('Join opens 15 min before', 'يفتح الدخول قبلها بـ١٥ دقيقة', 'Ouvre 15 min avant')}</span>`;
}
async function joinLive(id, d) {
  const x = ttAll().find(y => y.id === id); if (!x || !/^https:\/\//.test(x.link || '')) return;
  window.open(x.link, '_blank', 'noopener');
  if (isStudent()) {
    const ref = sdoc('joins', `${id}_${d}_${uid()}`);
    // the first join time is kept (on time or late); joining again only moves 'at'
    try { await F.updateDoc(ref, { at: F.serverTimestamp() }); }
    catch (e) { try { await F.setDoc(ref, { ttId: id, courseId: x.courseId, date: d, studentId: uid(), studentName: me.name || '', at: F.serverTimestamp(), first: F.serverTimestamp() }); } catch (e2) { console.warn(e2); } }
  }
}
function weekDates() { const b = new Date(); b.setHours(12, 0, 0, 0); b.setDate(b.getDate() + ttWeek * 7); return DAY_KEYS.map(i => { const d = new Date(b); d.setDate(b.getDate() + i); return ymd(d); }); }
function timetablePage() {
  ensureRecSub();
  const dates = weekDates(), now = localToday();
  const head = viewTitle(ttLabel(), L('Live classes and your weekly timetable', 'الحصص المباشرة وجدولك الأسبوعي', 'Cours en direct et emploi du temps'),
    `<div class="row">${canTeach() ? `<button onclick="scheduleClass()">＋ ${L('Schedule a class', 'جدولة حصة', 'Planifier un cours')}</button>` : ''}<button class="secondary" onclick="downloadIcs()">⤓ ${L('Add to my phone calendar', 'إضافة إلى تقويم هاتفي', 'Ajouter à mon agenda')}</button><button class="secondary" onclick="enableReminders()">🔔 ${L('Turn on reminders', 'تفعيل التنبيهات', 'Activer les rappels')}</button></div>`);
  const nav = `<div class="tabs"><button class="${ttWeek === 0 ? 'active' : ''}" onclick="setTtWeek(0)">${L('Next 7 days', 'الأيام السبعة القادمة', '7 prochains jours')}</button><button class="${ttWeek === 1 ? 'active' : ''}" onclick="setTtWeek(1)">${L('The week after', 'الأسبوع التالي', 'Semaine suivante')}</button></div>`;
  const days = dates.map(d => { const sl = slotsOn(d); if (!sl.length) return '';
    return `<div class="panel ttday"><h3>${d === now ? L('Today', 'اليوم', 'Aujourd’hui') + ' · ' : ''}${esc(new Date(d + 'T12:00:00').toLocaleDateString(lang, { weekday: 'long', day: 'numeric', month: 'long' }))}</h3>
      ${sl.map(x => { const st = slotState(x, d), c = ttCourse(x); return `<div class="ttslot"><span class="tttime" style="border-color:${courseColor(c.id ? c : { id: x.courseId })}">${fmtTime(x.start)}<small>${Number(x.minutes) || 45} ${L('min', 'د', 'min')}</small></span>
        <div class="ttbody"><b>${x.mode === 'room' ? '🏫' : '🎥'} ${esc(ttTitle(x))}</b><div class="hint">${esc(x.grade)} ${esc(x.class)} · ${esc(x.teacherName || '')}${x.mode === 'room' && x.room ? ' · ' + esc(x.room) : ''}${x.repeat === 'once' ? '' : ' · ' + L('every week', 'كل أسبوع', 'chaque semaine')}</div></div>
        <div class="row">${joinButton(x, d, st)}${slotRecording(x, d, st)}${canTeach() ? `${x.mode !== 'room' ? `<button class="tablebtn secondary" onclick="whoJoined('${esc(x.id)}','${d}')">${L('Who joined', 'من حضر', 'Présents')}</button>` : ''}${st === 'over' || st === 'live' ? `<button class="tablebtn secondary" onclick="openParticipation('${esc(x.id)}','${d}')">🙋 ${L('Participation', 'المشاركة', 'Participation')}</button>` : ''}<button class="tablebtn secondary" onclick="scheduleClass('${esc(x.id)}')">${t('edit')}</button>` : ''}</div></div>`; }).join('')}</div>`; }).join('');
  const partNote = isStudent() || isParent() ? `<p class="hint">🙋 ${L('In live classes your teacher notes joining on time, camera, taking part and following the class rules, and gives a participation score. You see the final score only.', 'في الحصص المباشرة يسجّل المعلم الدخول في الموعد والكاميرا والمشاركة واتباع قواعد الحصة، ويضع درجة مشاركة. ترى الدرجة النهائية فقط.', 'En direct, l’enseignant note ponctualité, caméra, participation et règles, et donne une note. Vous ne voyez que la note finale.')}</p>` : '';
  return head + liveBanner() + partNote + nav + (days || `<div class="panel empty">${canTeach() ? L('No classes scheduled yet. Tap “Schedule a class” to add your first one.', 'لا توجد حصص مجدولة بعد. اضغطي «جدولة حصة» لإضافة أول حصة.', 'Aucun cours planifié. Touchez « Planifier un cours ».') : L('No classes scheduled for these days.', 'لا توجد حصص في هذه الأيام.', 'Aucun cours ces jours-ci.')}</div>`)
    + `<p class="hint">${L('Reminders: “Add to my phone calendar” puts every class in your phone’s calendar with an alert 10 minutes before. “Turn on reminders” also alerts you while Pathways LMS is open.', 'التنبيهات: «إضافة إلى تقويم هاتفي» تضع كل حصة في تقويم الهاتف مع تنبيه قبلها بـ١٠ دقائق. و«تفعيل التنبيهات» ينبّهك أيضاً أثناء فتح Pathways LMS.', 'Rappels : « Ajouter à mon agenda » place chaque cours dans l’agenda du téléphone avec une alerte 10 min avant. « Activer les rappels » vous alerte aussi quand Pathways LMS est ouvert.')}</p>`;
}
function setTtWeek(w) { ttWeek = w; render(); }
function scheduleClass(id, onDate, forCourse) {
  const x = id ? (S.timetable || []).find(y => y.id === id) : null; ttEdit = id || null;
  const pickDay = onDate && /^\d{4}-\d{2}-\d{2}$/.test(onDate) ? onDate : '';
  const cs = myCourses(); if (!cs.length) return notify(L('Create a course first.', 'أنشئي مقرراً أولاً.', 'Créez d’abord un cours.'));
  ttMode = x ? x.mode || 'online' : 'online'; ttRepeat = x ? x.repeat || 'weekly' : 'weekly';
  const days = x ? x.days || [] : [pickDay ? new Date(pickDay + 'T12:00:00').getDay() : new Date().getDay()];
  modal(`<h2>${x ? L('Edit class', 'تعديل الحصة', 'Modifier le cours') : L('Schedule a class', 'جدولة حصة', 'Planifier un cours')}</h2>
  ${formSelect(navLabel('courses'), 'ttCourse', cs.map(c => c.id), x ? x.courseId : (forCourse && cs.find(c => c.id === forCourse) ? forCourse : (page === 'course' && openCourse && cs.find(c => c.id === openCourse) ? openCourse : cs[0].id)), cid => { const c = cs.find(y => y.id === cid); return c ? `${c.title} — ${c.grade} ${c.class}` : cid; })}
  ${formInput(L('Title (optional)', 'العنوان (اختياري)', 'Titre (facultatif)'), 'ttTitle', x ? x.title || '' : '', 'text', `maxlength="120" placeholder="${esc(L('e.g. Tajweed revision', 'مثال: مراجعة التجويد', 'ex. Révision'))}"`)}
  <div class="tabs"><button type="button" id="ttRw" class="${ttRepeat === 'weekly' ? 'active' : ''}" onclick="setTtRepeat('weekly')">${L('Every week', 'كل أسبوع', 'Chaque semaine')}</button><button type="button" id="ttRo" class="${ttRepeat === 'once' ? 'active' : ''}" onclick="setTtRepeat('once')">${L('One time', 'مرة واحدة', 'Une fois')}</button></div>
  <div id="ttWeekly" style="display:${ttRepeat === 'weekly' ? 'block' : 'none'}"><div class="field"><label>${L('Days', 'الأيام', 'Jours')}</label><div class="daypick">${DAY_KEYS.map(i => `<label><input type="checkbox" id="ttD${i}" ${days.includes(i) ? 'checked' : ''}> ${esc(dayName(i, 'short'))}</label>`).join('')}</div></div>
  <div class="formgrid">${formInput(L('From', 'من', 'Du'), 'ttFrom', x ? x.from || localToday() : pickDay || localToday(), 'date')}${formInput(L('Until (optional)', 'حتى (اختياري)', 'Jusqu’au (facultatif)'), 'ttUntil', x ? x.until || '' : '', 'date')}</div></div>
  <div id="ttOnce" style="display:${ttRepeat === 'once' ? 'block' : 'none'}">${formInput(t('date'), 'ttDate', x ? x.date || localToday() : pickDay || localToday(), 'date')}</div>
  <div class="formgrid">${formInput(L('Starts at', 'تبدأ الساعة', 'Début'), 'ttStart', x ? x.start : '09:00', 'time')}${formSelect(L('Length', 'المدة', 'Durée'), 'ttMin', ['30', '40', '45', '50', '60', '90'], String(x ? x.minutes || 45 : 45), v => v + ' ' + L('minutes', 'دقيقة', 'minutes'))}</div>
  <div class="tabs"><button type="button" id="ttMo" class="${ttMode === 'online' ? 'active' : ''}" onclick="setTtMode('online')">🎥 ${L('Online class', 'حصة أونلاين', 'En ligne')}</button><button type="button" id="ttMr" class="${ttMode === 'room' ? 'active' : ''}" onclick="setTtMode('room')">🏫 ${L('In school', 'في المدرسة', 'En classe')}</button></div>
  <div id="ttOnline" style="display:${ttMode === 'online' ? 'block' : 'none'}"><div class="field"><label for="ttLink">${L('Video link', 'رابط الفيديو', 'Lien vidéo')}</label><div class="row"><input id="ttLink" value="${esc(x ? x.link || '' : '')}" placeholder="https://meet.google.com/…" style="flex:1;min-width:0"><a class="dlbtn" href="https://meet.google.com/new" target="_blank" rel="noopener">＋ ${L('New Google Meet link', 'رابط Google Meet جديد', 'Nouveau lien Meet')}</a></div>
  <span class="hint">${L('Signed in with your school Google account, tap “New Google Meet link”, copy the link Meet shows and paste it here. Use the same link every week. No school Google account yet? ', 'سجّلي الدخول بحساب Google المدرسي، واضغطي «رابط Google Meet جديد»، وانسخي الرابط الذي يظهر والصقيه هنا. استخدمي الرابط نفسه كل أسبوع. لا يوجد حساب Google مدرسي بعد؟ ', 'Connecté avec le compte Google de l’école, touchez « Nouveau lien Meet », copiez le lien et collez-le ici. Pas encore de compte Google d’école ? ')}<a href="#" onclick="makeRoom();return false">${L('Use a free Jitsi room for now', 'استخدمي غرفة Jitsi مجانية مؤقتاً', 'Utiliser une salle Jitsi gratuite')}</a>.</span><div id="ttJitsiNote" class="notice" style="display:${x && isJitsi(x.link) ? 'block' : 'none'};margin-top:8px">${jitsiTeacherNote()}</div></div></div>
  <div id="ttRoom" style="display:${ttMode === 'room' ? 'block' : 'none'}">${formInput(L('Room', 'القاعة', 'Salle'), 'ttRoomName', x ? x.room || '' : '', 'text', 'maxlength="40"')}</div>
  ${x ? '' : `<label class="checkline"><input type="checkbox" id="ttTell" checked> ${L('Tell the class in Announcements', 'إبلاغ الفصل في الإعلانات', 'Prévenir la classe dans les annonces')}</label>`}
  <div class="row"><button onclick="saveClass()">${t('save')}</button>${x ? `<button class="warn" onclick="deleteClass('${esc(x.id)}')">${L('Delete', 'حذف', 'Supprimer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
function setTtRepeat(r) { ttRepeat = r; const w = document.getElementById('ttWeekly'), o = document.getElementById('ttOnce'); if (w) w.style.display = r === 'weekly' ? 'block' : 'none'; if (o) o.style.display = r === 'once' ? 'block' : 'none'; document.getElementById('ttRw').className = r === 'weekly' ? 'active' : ''; document.getElementById('ttRo').className = r === 'once' ? 'active' : ''; }
function setTtMode(m) { ttMode = m; document.getElementById('ttOnline').style.display = m === 'online' ? 'block' : 'none'; document.getElementById('ttRoom').style.display = m === 'room' ? 'block' : 'none'; document.getElementById('ttMo').className = m === 'online' ? 'active' : ''; document.getElementById('ttMr').className = m === 'room' ? 'active' : ''; }
function makeRoom() {
  const c = S.courses.find(y => y.id === val('ttCourse')) || {};
  const slug = String(c.title || 'Class').normalize('NFKD').replace(/[^A-Za-z0-9]+/g, '').slice(0, 20) || 'Class';
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(6))).map(b => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
  const el = document.getElementById('ttLink'); if (el) el.value = `https://meet.jit.si/PathwaysLMS-${slug}-${rnd}`;
  const h = document.getElementById('ttJitsiNote'); if (h) h.style.display = 'block';
}
// meet.jit.si now asks the first person in a room to sign in (Google, GitHub or Facebook). Until the teacher does, students wait.
const isJitsi = link => /^https:\/\/meet\.jit\.si\//i.test(String(link || ''));
const jitsiTeacherNote = () => L('Free Jitsi room: open it a few minutes early and sign in with Google, GitHub or Facebook when Jitsi asks. Students can only come in after you do.', 'غرفة Jitsi المجانية: افتحها قبل الحصة ببضع دقائق وسجّل الدخول بحساب Google أو GitHub أو Facebook عندما يطلب Jitsi ذلك. لا يستطيع الطلاب الدخول إلا بعدك.', 'Salle Jitsi gratuite : ouvrez-la quelques minutes avant et connectez-vous (Google, GitHub ou Facebook). Les élèves entrent seulement après vous.');
const jitsiStudentNote = () => L('If the room says it’s waiting for the host, stay on that page. The class opens as soon as your teacher arrives.', 'إذا ظهر أن الغرفة تنتظر المعلّم، ابقَ في الصفحة. ستبدأ الحصة بمجرد وصول معلمك.', 'Si la salle attend l’hôte, restez sur la page : le cours s’ouvre dès l’arrivée de l’enseignant.');
async function saveClass() {
  const c = S.courses.find(y => y.id === val('ttCourse')); if (!c) return;
  const days = DAY_KEYS.filter(i => { const el = document.getElementById('ttD' + i); return el && el.checked; });
  const link = val('ttLink').trim(), start = val('ttStart');
  if (!/^\d{2}:\d{2}$/.test(start)) return notify(L('Choose a start time.', 'اختاري وقت البدء.', 'Choisissez l’heure.'));
  if (ttRepeat === 'weekly' && !days.length) return notify(L('Tick at least one day.', 'اختاري يوماً واحداً على الأقل.', 'Cochez au moins un jour.'));
  if (ttMode === 'online' && !/^https:\/\/[^\s]+$/.test(link)) return notify(L('Add a video link that starts with https://, or tap “Make a free video room”.', 'أضيفي رابط فيديو يبدأ بـ https:// أو اضغطي «إنشاء غرفة فيديو مجانية».', 'Ajoutez un lien https:// ou créez une salle gratuite.'));
  const d = { courseId: c.id, grade: c.grade, class: c.class, title: val('ttTitle').trim().slice(0, 120), teacherId: c.teacherId || uid(), teacherName: c.teacherName || me.name || '',
    repeat: ttRepeat, days: ttRepeat === 'weekly' ? days : [], from: ttRepeat === 'weekly' ? val('ttFrom') || localToday() : '', until: ttRepeat === 'weekly' ? val('ttUntil') || '' : '', date: ttRepeat === 'once' ? val('ttDate') || localToday() : '',
    start, minutes: Number(val('ttMin')) || 45, mode: ttMode, link: ttMode === 'online' ? link.slice(0, 500) : '', room: ttMode === 'room' ? val('ttRoomName').trim().slice(0, 40) : '', updatedBy: uid(), updatedAt: F.serverTimestamp() };
  const tell = !ttEdit && document.getElementById('ttTell') && document.getElementById('ttTell').checked;
  closeModal();
  const ok = await guard(() => ttEdit ? F.updateDoc(sdoc('timetable', ttEdit), d) : F.addDoc(scol('timetable'), d));
  if (ok && tell) {
    const when = d.repeat === 'once' ? `${fmtDate(d.date)} ${fmtTime(d.start)}` : `${d.days.map(i => dayName(i)).join(L(', ', '، ', ', '))} ${fmtTime(d.start)}`;
    const body = (d.mode === 'online' ? L('Live online class', 'حصة مباشرة أونلاين', 'Cours en ligne') : L('Class in school', 'حصة في المدرسة', 'Cours en classe') + (d.room ? ' · ' + d.room : '')) + ': ' + when + '. ' + L('Open Timetable in Pathways LMS to join and add it to your phone calendar.', 'افتح «الجدول» في Pathways LMS للدخول وإضافتها إلى تقويم هاتفك.', 'Ouvrez l’emploi du temps dans Pathways LMS pour rejoindre et l’ajouter à votre agenda.');
    await guard(() => F.addDoc(scol('news'), { title: ('📅 ' + (d.title || c.title)).slice(0, 160), body: body.slice(0, 4000), audience: 'class', grade: c.grade, class: c.class, date: today(), authorId: uid(), authorName: me.name || '', createdAt: F.serverTimestamp() }));
  }
}
function deleteClass(id) { closeModal(); ask(L('Delete this class from the timetable?', 'حذف هذه الحصة من الجدول؟', 'Supprimer ce cours ?'), () => guard(() => F.deleteDoc(sdoc('timetable', id)))); }
async function whoJoined(id, d) {
  const x = (S.timetable || []).find(y => y.id === id); if (!x) return;
  let js = [];
  try { js = list(await F.getDocs(F.query(scol('joins'), F.where('ttId', '==', id), F.where('date', '==', d)))); } catch (e) { return notify(t('loadErr')); }
  const roster = rosterFor(x.grade, x.class), inn = new Set(js.map(j => j.studentId));
  liveAtt = { x, d, inn: [...inn] };
  modal(`<h2>${L('Who joined', 'من حضر', 'Présents')}: ${esc(ttTitle(x))}</h2><p class="hint">${fmtDate(d)} · ${fmtTime(x.start)} · ${js.length}/${roster.length || '—'}</p>
  <div class="scroll" style="max-height:50vh">${roster.map(s => `<div class="row space item"><span>${esc(s.name)}</span>${inn.has(s.id) ? `<span class="pill">✓ ${L('Joined', 'دخل', 'Présent')}</span>` : `<span class="pill gold">${L('Not yet', 'لم يدخل', 'Pas encore')}</span>`}</div>`).join('') || js.map(j => `<div class="item">✓ ${esc(j.studentName)}</div>`).join('') || '<p class="hint">—</p>'}</div>
  ${roster.length ? `<div class="row"><button onclick="markJoinedPresent()">✓ ${L('Save as attendance', 'حفظها كحضور', 'Enregistrer comme présences')}</button><button class="secondary" onclick="openParticipation('${esc(x.id)}','${d}')">🙋 ${L('Participation scores', 'درجات المشاركة', 'Notes de participation')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div><p class="hint">${L('Students who joined are marked present, the others absent. You can still change any of them on the Attendance page.', 'يُسجَّل من دخل حاضراً والباقون غائبين، ويمكنك تعديل أي منهم في صفحة الحضور.', 'Les élèves présents sont notés présents, les autres absents. Modifiable dans Présences.')}</p>` : ''}`);
}
let liveAtt = null;
async function markJoinedPresent() {
  if (!liveAtt) return; const { x, d, inn } = liveAtt; closeModal();
  const ok = await guard(async () => { for (const s of rosterFor(x.grade, x.class)) await F.setDoc(sdoc('attendance', `${x.courseId}_${d}_${s.id}`), { courseId: x.courseId, date: d, studentId: s.id, studentName: s.name || '', grade: x.grade, class: x.class, status: inn.includes(s.id) ? 'present' : 'absent', markedBy: uid(), updatedAt: F.serverTimestamp() }); });
  if (ok) notify(t('saved'));
}
/* ---------- live class participation: a suggested score per student that the teacher checks and changes ----------
   Built only from what the app records (who tapped Join, and when) and what the teacher ticks while teaching or while
   watching the recording: camera, taking part, class rules and focus. No video, face or attention analysis.
   Staff-only notes: participation/{ttId}_{date}_{studentId}. Final marks students and parents can see:
   partScores/{same id}. Each quarter's average also goes into the gradebook as one "Live class participation" mark. */
let PS = null;
const partId = (ttId, d, s) => `${ttId}_${d}_${s}`;
const tsVal = v => !v ? 0 : v.toMillis ? v.toMillis() : v.seconds !== undefined ? v.seconds * 1000 : Number(v) || 0;
function slotFor(ttId, d, rec) {
  const x = (S.timetable || []).find(y => y.id === ttId);
  if (x) return x;
  return rec ? { id: ttId, courseId: rec.courseId, grade: rec.grade, class: rec.class, title: rec.title, start: '', mode: 'online', teacherId: rec.teacherId, teacherName: rec.teacherName } : null;
}
const partLvl = () => ({
  cam: [['on', L('On', 'مفتوحة', 'Allumée')], ['part', L('Part', 'جزئياً', 'En partie')], ['off', L('Off', 'مغلقة', 'Éteinte')]],
  yn: [['yes', L('Yes', 'نعم', 'Oui')], ['some', L('Partly', 'جزئياً', 'En partie')], ['no', L('No', 'لا', 'Non')]]
});
async function openParticipation(ttId, d, recId) {
  const rec = recId ? S_rec.find(r => r.id === recId) : recFor(ttId, d);
  const x = slotFor(ttId, d, rec); if (!x) return;
  const c = S.courses.find(y => y.id === x.courseId);
  if (!c || !(isAdmin() || teachesCourse(c))) return notify(L('Only this class’s teachers can do this.', 'هذا متاح لمعلمي هذا الفصل فقط.', 'Réservé aux enseignants de cette classe.'));
  modal(`<h2>🙋 ${L('Participation', 'المشاركة', 'Participation')}</h2><p class="hint">${t('loading')}</p>`);
  let js = [], ex = [], at = [];
  try {
    [js, ex, at] = await Promise.all([
      x.mode === 'room' ? Promise.resolve([]) : F.getDocs(F.query(scol('joins'), F.where('ttId', '==', ttId), F.where('date', '==', d))).then(list),
      F.getDocs(F.query(scol('participation'), F.where('ttId', '==', ttId), F.where('date', '==', d))).then(list),
      F.getDocs(F.query(scol('attendance'), F.where('courseId', '==', x.courseId), F.where('date', '==', d))).then(list)
    ]);
  } catch (e) { console.warn(e); closeModal(); return notify(t('loadErr')); }
  const roster = rosterFor(x.grade, x.class), rows = {};
  const camReq = ex.length ? ex[0].camReq !== false : x.mode !== 'room';
  for (const s of roster) {
    const j = js.find(y => y.studentId === s.id), e = ex.find(y => y.studentId === s.id), a = at.find(y => y.studentId === s.id);
    const joinedAt = j ? tsVal(j.first || j.at) : 0;
    const autoJoin = x.mode === 'room' ? !!a && (a.status === 'present' || a.status === 'late') : !!j;
    const lateAuto = x.mode === 'room' ? (a && a.status === 'late' ? PT.LATE_AFTER_MIN + 1 : 0) : (joinedAt && x.start ? PT.lateMinutes(joinedAt, d, x.start) : null);
    rows[s.id] = e ? { name: s.name, status: e.status, joinedAt, lateMin: e.lateMin ?? lateAuto, cam: e.cam || '', part: e.part || 0, rules: e.rules || '', focus: e.focus || '', score: e.score ?? null, edited: e.score !== e.suggested, note: e.note || '', sent: e.sent === true, auto: autoJoin }
      : { name: s.name, status: autoJoin ? 'joined' : (a && a.status === 'excused' ? 'excused' : 'absent'), joinedAt, lateMin: lateAuto, cam: 'on', part: 0, rules: 'yes', focus: 'yes', score: null, edited: false, note: '', sent: false, auto: autoJoin };
  }
  PS = { x, d, c, rows, camReq, rec, sent: ex.some(e => e.sent), owner: isAdmin() || teachesCourse(c, true) };
  for (const id of Object.keys(rows)) partSuggest(id);
  drawParticipation();
}
function partSuggest(id) {
  const r = PS.rows[id]; if (!r) return;
  const sg = PT.suggestScore({ joined: r.status === 'joined', lateMin: r.lateMin, cam: r.cam, part: r.part, rules: r.rules, focus: r.focus }, { camReq: PS.camReq });
  r.suggested = sg.score;
  if (!r.edited || r.score === null || r.status !== 'joined') r.score = sg.score;
}
function partRow(id) {
  const r = PS.rows[id], lv = partLvl(), on = r.status === 'joined';
  const seg = (field, opts) => `<span class="pseg" role="group">${opts.map(([v, l]) => `<button type="button" class="secondary${r[field] === v ? ' on' : ''}" aria-pressed="${r[field] === v}" onclick="partSet('${esc(id)}','${field}','${v}')">${esc(l)}</button>`).join('')}</span>`;
  const when = r.joinedAt ? new Date(r.joinedAt).toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' }) : '';
  const late = Number(r.lateMin) || 0;
  const joinTxt = PS.x.mode === 'room' ? (r.auto ? L('Present (attendance)', 'حاضر (الحضور)', 'Présent (appel)') : L('Not marked present', 'غير مسجّل حاضراً', 'Pas noté présent'))
    : r.auto ? `${L('Joined', 'دخل', 'Entré')} ${esc(when)}${late > PT.LATE_AFTER_MIN ? ` · <b>${late} ${L('min late', 'دقيقة تأخير', 'min de retard')}</b>` : ` · ${L('on time', 'في الموعد', 'à l’heure')}`}` : L('Did not tap Join', 'لم يضغط «دخول»', 'N’a pas rejoint');
  return `<div class="prow ${on ? '' : 'off'}" id="pr_${esc(id)}"><div class="row space"><b>${esc(r.name)}</b><span class="hint">${joinTxt}</span></div>
    <div class="row pline"><span class="plabel">${L('In class', 'في الحصة', 'En classe')}</span><span class="pseg">${[['joined', L('Joined', 'حضر', 'Présent')], ['absent', L('Absent', 'غائب', 'Absent')], ['excused', L('Excused', 'بعذر', 'Excusé')]].map(([v, l]) => `<button type="button" class="secondary${r.status === v ? ' on' : ''}" aria-pressed="${r.status === v}" onclick="partSet('${esc(id)}','status','${v}')">${esc(l)}</button>`).join('')}</span>
      ${on && late > 0 ? `<label class="hint pinline">${L('Minutes late', 'دقائق التأخير', 'Minutes de retard')} <input type="number" min="0" max="240" value="${late}" style="width:70px" onchange="partSet('${esc(id)}','lateMin',this.value)"></label>` : ''}</div>
    ${on ? `${PS.camReq ? `<div class="row pline"><span class="plabel">📷 ${L('Camera', 'الكاميرا', 'Caméra')}</span>${seg('cam', lv.cam)}</div>` : ''}
    <div class="row pline"><span class="plabel">🙋 ${L('Took part', 'شارك', 'A participé')}</span><span class="pcount"><button type="button" class="secondary" aria-label="${esc(L('One less', 'أقل بواحد', 'Un de moins'))}" onclick="partSet('${esc(id)}','part',${Math.max(0, (r.part || 0) - 1)})">−</button><b>${r.part >= 3 ? '3+' : r.part || 0}</b><button type="button" class="secondary" aria-label="${esc(L('One more', 'أكثر بواحد', 'Un de plus'))}" onclick="partSet('${esc(id)}','part',${Math.min(3, (r.part || 0) + 1)})">＋</button></span><span class="hint">${L('answered, asked, spoke or wrote in the chat', 'أجاب أو سأل أو تحدّث أو كتب في المحادثة', 'a répondu, demandé, parlé ou écrit')}</span></div>
    <div class="row pline"><span class="plabel">📏 ${L('Class rules', 'قواعد الحصة', 'Règles')}</span>${seg('rules', lv.yn)}</div>
    <div class="row pline"><span class="plabel">🎯 ${L('Focused', 'التركيز', 'Concentré')}</span>${seg('focus', lv.yn)}</div>
    <div class="row pline pscore"><span class="plabel">${L('Score', 'الدرجة', 'Note')}</span><span class="hint">${L('Suggested', 'المقترحة', 'Suggérée')} <b>${r.suggested}</b>/10</span>
      <input type="number" min="0" max="10" step="0.5" value="${r.score ?? ''}" aria-label="${esc(L('Score out of 10', 'الدرجة من ١٠', 'Note sur 10'))}" style="width:80px" onchange="partSet('${esc(id)}','score',this.value)"> /10
      ${r.edited && r.score !== r.suggested ? `<button type="button" class="tablebtn secondary" onclick="partSet('${esc(id)}','score','')">↺ ${L('Use suggested', 'استخدام المقترحة', 'Reprendre la suggestion')}</button>` : ''}</div>
    <input class="pnote" maxlength="200" value="${esc(r.note)}" placeholder="${esc(L('Private note for staff (optional)', 'ملاحظة خاصة بالطاقم (اختياري)', 'Note privée pour le personnel (facultatif)'))}" onchange="partSet('${esc(id)}','note',this.value)">`
    : `<p class="hint">${r.status === 'excused' ? L('No participation score. Excused in attendance.', 'بلا درجة مشاركة، معذور في الحضور.', 'Pas de note, excusé.') : L('No participation score. The absence counts in attendance only.', 'بلا درجة مشاركة، ويُحتسب الغياب في الحضور فقط.', 'Pas de note. L’absence compte seulement dans l’appel.')}</p>`}</div>`;
}
function drawParticipation() {
  const { x, d, rec } = PS, ids = Object.keys(PS.rows);
  const did = rec ? driveId(rec.link) : '';
  const scored = ids.filter(i => PS.rows[i].status === 'joined');
  const avg = scored.length ? Math.round(scored.reduce((n, i) => n + (Number(PS.rows[i].score) || 0), 0) / scored.length * 10) / 10 : null;
  modal(`<h2>🙋 ${L('Participation', 'المشاركة', 'Participation')}: ${esc(ttTitle(x))}</h2>
  <p class="hint">${fmtDate(d)}${x.start ? ' · ' + fmtTime(x.start) : ''} · ${esc(x.grade)} ${esc(x.class)} · ${scored.length}/${ids.length} ${L('in class', 'حضروا', 'présents')}${avg !== null ? ` · ${L('class average', 'متوسط الفصل', 'moyenne')} ${avg}/10` : ''}</p>
  ${rec ? (did ? `<details class="pvid" open><summary>🎥 ${L('Watch the recording while you mark', 'شاهدي التسجيل أثناء التقييم', 'Regarder l’enregistrement')}</summary><div class="vidwrap"><iframe src="https://drive.google.com/file/d/${did}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe></div></details>` : `<p><a class="dlbtn" href="${esc(rec.link)}" target="_blank" rel="noopener">🎥 ${L('Open the recording', 'افتحي التسجيل', 'Ouvrir l’enregistrement')}</a></p>`) : ''}
  <div class="notice" style="margin:8px 0">${L('Each score is a suggestion from joining on time, camera, taking part, class rules and focus. Change anything you like: your score is the one that counts. Students and parents see only the final score.', 'كل درجة اقتراح مبني على الدخول في الموعد والكاميرا والمشاركة وقواعد الحصة والتركيز. غيّري ما تشائين، فدرجتك هي التي تُحتسب. يرى الطلاب والأهل الدرجة النهائية فقط.', 'Chaque note est une suggestion. Changez ce que vous voulez : votre note compte. Élèves et parents ne voient que la note finale.')}</div>
  <label class="checkline"><input type="checkbox" ${PS.camReq ? 'checked' : ''} onchange="partCam(this.checked)"> 📷 ${L('Cameras are expected in this class', 'الكاميرا مطلوبة في هذه الحصة', 'Caméra attendue dans ce cours')}</label>
  <div class="scroll" style="max-height:58vh">${ids.map(partRow).join('') || `<p class="hint">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</p>`}</div>
  ${ids.length ? `<div class="row" style="margin-top:10px">${PS.owner ? `<button onclick="saveParticipation(true)">✓ ${PS.sent ? L('Send updated scores', 'إرسال الدرجات المحدّثة', 'Envoyer les notes à jour') : L('Send scores', 'إرسال الدرجات', 'Envoyer les notes')}</button>` : ''}<button class="secondary" onclick="saveParticipation(false)">${L('Save for later', 'حفظ لوقت لاحق', 'Enregistrer pour plus tard')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>
  <p class="hint">${PS.owner ? L('Send scores puts them in the gradebook as this quarter’s live class participation, the average of every class you sent. You can come back and change them.', '«إرسال الدرجات» يضعها في سجل الدرجات كمشاركة الحصص المباشرة لهذا الربع، وهي متوسط كل الحصص التي أرسلتِها. ويمكنك العودة وتعديلها.', 'Envoyer les met dans le carnet de notes comme participation du trimestre (moyenne des cours envoyés).') : L('As a covering substitute you can save the ticks. The class teacher sends the scores.', 'بصفتك معلمة بديلة للتغطية يمكنك حفظ الاختيارات، وترسل المعلمة الأساسية الدرجات.', 'En remplacement, vous enregistrez ; l’enseignant envoie les notes.')}</p>` : ''}`);
}
function partSet(id, field, v) {
  const r = PS && PS.rows[id]; if (!r) return;
  if (field === 'part') r.part = Math.max(0, Math.min(3, Number(v) || 0));
  else if (field === 'lateMin') r.lateMin = Math.max(0, Math.min(240, Math.round(Number(v) || 0)));
  else if (field === 'score') { if (v === '' || v === null) { r.edited = false; } else { r.score = PT.roundHalf(Math.max(0, Math.min(10, Number(v) || 0))); r.edited = true; } }
  else if (field === 'note') { r.note = String(v || '').slice(0, 200); return; }
  else if (field === 'status') { r.status = v; if (v === 'joined' && r.lateMin === null) r.lateMin = 0; }
  else r[field] = v;
  partSuggest(id);
  const el = document.getElementById('pr_' + id); if (el) el.outerHTML = partRow(id);
}
function partCam(on) { PS.camReq = !!on; Object.keys(PS.rows).forEach(partSuggest); drawParticipation(); }
async function saveParticipation(send) {
  if (!PS) return; const { x, d, c } = PS; if (send && !PS.owner) return;
  const by = uid(), ids = Object.keys(PS.rows), wasSent = new Set(ids.filter(i => PS.rows[i].sent));
  const ok = await guard(async () => {
    for (const id of ids) {
      const r = PS.rows[id], on = r.status === 'joined';
      await F.setDoc(sdoc('participation', partId(x.id, d, id)), { ttId: x.id, courseId: c.id, date: d, studentId: id, studentName: String(r.name || '').slice(0, 100), grade: c.grade, class: c.class,
        status: r.status, lateMin: on ? Number(r.lateMin) || 0 : 0, cam: on && PS.camReq ? r.cam : '', part: on ? r.part || 0 : 0, rules: on ? r.rules : '', focus: on ? r.focus : '', camReq: PS.camReq,
        suggested: on ? r.suggested : null, score: on ? r.score : null, note: r.note || '', sent: send || r.sent, by, at: F.serverTimestamp() });
      if (send && on && r.score !== null) await F.setDoc(sdoc('partScores', partId(x.id, d, id)), { ttId: x.id, courseId: c.id, date: d, studentId: id, grade: c.grade, class: c.class, score: r.score, max: PT.PART_POINTS, pct: Math.round(r.score / PT.PART_POINTS * 1000) / 10, by, at: F.serverTimestamp() });
      else if (send && wasSent.has(id)) await F.deleteDoc(sdoc('partScores', partId(x.id, d, id)));
      if (send) r.sent = true;
    }
    if (send) await partToGradebook(c, d, ids);
  });
  if (!ok) return;
  if (send) PS.sent = true;
  rollCache = {};
  closeModal(); notify(send ? L('Scores sent. Students and parents now see the final score for this class.', 'أُرسلت الدرجات. يرى الطلاب والأهل الآن الدرجة النهائية لهذه الحصة.', 'Notes envoyées. Élèves et parents voient la note finale.') : t('saved'));
  if (send) logAct('participation', `${c.title} · ${d}`);
}
// The quarter's average for each student becomes one mark in the gradebook (category: participation, out of 100).
async function partToGradebook(c, d, ids) {
  const n = PT.quarterOf(school && school.calendar, d); if (!n) return;
  const q = (PT.cleanCalendar(school && school.calendar) || PT.defaultCalendar(d)).q[n - 1];
  const aid = `live-${c.id}-${q.from}-q${n}`.replace(/[^A-Za-z0-9_-]/g, '');
  const ar = sdoc('assignments', aid);
  const cur = await F.getDoc(ar);
  if (!cur.exists()) await F.setDoc(ar, { courseId: c.id, grade: c.grade, class: c.class, type: 'task', category: 'participation', live: true, period: 'q' + n, title: L(`🎥 Live class participation · Quarter ${n}`, `🎥 المشاركة في الحصص المباشرة · الربع ${n}`, `🎥 Participation en direct · Trimestre ${n}`).slice(0, 160),
    unit: '', instructions: L('Your teacher gives this mark from your live classes this quarter: joining on time, camera, taking part, following the class rules and focus. It is the average of the classes so far.', 'يضع معلمك هذه الدرجة من حصصك المباشرة في هذا الربع: الدخول في الموعد والكاميرا والمشاركة واتباع قواعد الحصة والتركيز، وهي متوسط الحصص حتى الآن.', 'Note donnée par votre enseignant à partir des cours en direct du trimestre.'),
    due: q.to, dueKey: dueKeyOf(q.to), points: 100, published: true, skill: '', rubric: [], versions: { support: '', extension: '' }, questions: [], createdBy: uid(), createdAt: F.serverTimestamp(), updatedBy: uid(), updatedAt: F.serverTimestamp() });
  for (const sidv of ids) {
    const r = PS.rows[sidv];
    const agg = await F.getAggregateFromServer(F.query(scol('partScores'), F.where('courseId', '==', c.id), F.where('studentId', '==', sidv), F.where('date', '>=', q.from), F.where('date', '<=', q.to)), { n: F.count(), avg: F.average('pct') });
    const { n: cnt, avg } = agg.data();
    const base = { assignmentId: aid, courseId: c.id, studentId: sidv, studentName: String(r.name || '').slice(0, 120), grade: c.grade, class: c.class, dueKey: dueKeyOf(q.to), text: '', link: '', feedback: '', markedBy: uid(), markedAt: F.serverTimestamp() };
    const mark = cnt ? { status: 'marked', score: Math.round(Math.min(100, avg) * 10) / 10 } : { status: 'excused', score: null };
    const sref = sdoc('submissions', `${aid}_${sidv}`);
    try { await F.updateDoc(sref, { ...mark, feedback: '', markedBy: uid(), markedAt: F.serverTimestamp() }); }
    catch (e) { await F.setDoc(sref, { ...base, ...mark }); }
  }
}

/* ---------- attendance and participation, week by week, by quarter, mid-term and final ---------- */
let rollCache = {}, rollBusy = {};
const ROLL_TTL = 30 * 6e4;
const partOn = () => !!(F.getAggregateFromServer);
// Three small counting queries per period (each costs about one read on the free plan).
async function rollPeriod(base, p) {
  const att = [F.where('date', '>=', p.from), F.where('date', '<=', p.to)];
  const [all, pres, ps] = await Promise.all([
    F.getCountFromServer(F.query(scol('attendance'), ...base, ...att)),
    F.getCountFromServer(F.query(scol('attendance'), ...base, F.where('status', 'in', ['present', 'late']), ...att)),
    F.getAggregateFromServer(F.query(scol('partScores'), ...base, ...att), { n: F.count(), avg: F.average('pct') })
  ]);
  const pd = ps.data();
  return { ...p, total: all.data().count, present: pres.data().count, pn: pd.n, pavg: pd.n ? pd.avg : null };
}
function rollPeriodsFor() { return PT.periods(school && school.calendar, localToday()); }
async function loadRoll(key, base, wide) {
  const c = rollCache[key]; if ((c && Date.now() - c.at < ROLL_TTL) || rollBusy[key]) return;
  rollBusy[key] = true;
  try {
    const P = rollPeriodsFor(), weeks = wide ? PT.lastWeeks(localToday(), 6) : [];
    const want = wide ? [...weeks, ...P.quarters.filter(q => q.started), P.mid, P.final] : [P.week];
    const got = await Promise.all(want.map(p => rollPeriod(base, p)));
    const byKey = k => got.find(g => g.key === k);
    rollCache[key] = { at: Date.now(), weeks: wide ? got.slice(0, weeks.length) : [], quarters: wide ? P.quarters.map(q => byKey(q.key) || { ...q, total: 0, present: 0, pn: 0, pavg: null }) : [], mid: byKey('mid'), final: byKey('final'), week: wide ? got[weeks.length - 1] : got[0], current: P.current };
  } catch (e) { console.warn('roll-up', e); rollCache[key] = { at: Date.now(), error: true }; }
  rollBusy[key] = false; softRender();
}
const toneCls = p => { const v = PT.tone(p); return v === null ? 'pt-none' : 'pt-' + v; };
function ring(p, big) {
  const v = p === null ? 0 : p;
  return `<span class="pring ${toneCls(p)}${big ? ' big' : ''}" style="--p:${v}" role="img" aria-label="${p === null ? '—' : v + '%'}"><b>${p === null ? '—' : v + '%'}</b></span>`;
}
function rollTile(label, x, sub) {
  if (!x) return '';
  const ap = PT.pctOf(x.present, x.total), pp = x.pavg === null ? null : Math.round(x.pavg);
  return `<div class="ptile"><div class="hint ptlabel">${label}</div>${ring(ap, true)}<div class="ptcount">${x.total ? `${x.present}/${x.total} ${L('classes', 'حصة', 'cours')}` : L('No classes yet', 'لا حصص بعد', 'Aucun cours')}</div>
    <div class="ptpart ${toneCls(pp)}">🙋 ${pp === null ? '—' : (Math.round(x.pavg / 10 * 10) / 10) + '/10'}<span class="hint"> · ${x.pn} ${L('live', 'مباشرة', 'en direct')}</span></div>${sub ? `<div class="hint">${sub}</div>` : ''}</div>`;
}
const qName = n => L(`Quarter ${n}`, `الربع ${n}`, `Trimestre ${n}`);
const soFar = x => x && !x.done ? L('so far', 'حتى الآن', 'jusqu’ici') : '';
// One student's roll-up across all their courses (students, parents, staff).
function rollPanel(studentId, name) {
  if (!partOn()) return '';
  const key = 's:' + studentId, r = rollCache[key];
  if (!r) loadRoll(key, [F.where('studentId', '==', studentId)], true);
  const head = `<h2>📊 ${L('Attendance and taking part', 'الحضور والمشاركة', 'Présence et participation')}${name ? ` · <span class="hint">${esc(name)}</span>` : ''}</h2>`;
  if (!r) return `<div class="panel proll">${head}<p class="hint">${t('loading')}</p></div>`;
  if (r.error) return `<div class="panel proll">${head}<p class="hint">${t('loadErr')}</p></div>`;
  const streak = PT.fullWeeks(r.weeks);
  const strip = r.weeks.map(w => { const p = PT.pctOf(w.present, w.total), pp = w.pavg === null ? null : Math.round(w.pavg);
    return `<div class="pweek" title="${esc(fmtDate(w.from))}: ${p === null ? '—' : p + '%'}${pp === null ? '' : ' · 🙋 ' + pp + '%'}"><div class="pwbar"><i class="${toneCls(p)}" style="height:${p === null ? 4 : Math.max(6, p)}%"></i>${pp === null ? '' : `<em class="${toneCls(pp)}" style="bottom:${Math.max(4, pp)}%"></em>`}</div><span class="hint">${esc(new Date(w.from + 'T12:00:00').toLocaleDateString(lang === 'ar' ? 'ar-EG' : lang, { day: 'numeric', month: 'short' }))}</span></div>`; }).join('');
  const cur = r.current ? r.quarters.find(q => q.key === r.current.key) : null;
  const done = r.quarters.filter(q => q.done && q.total);
  return `<div class="panel proll">${head}
    <div class="ptiles">${rollTile(L('This week', 'هذا الأسبوع', 'Cette semaine'), r.week)}${cur ? rollTile(qName(cur.n), cur, soFar(cur)) : ''}${rollTile(L('Mid-term', 'منتصف العام', 'Mi-parcours'), r.mid, soFar(r.mid))}${rollTile(L('Final', 'نهاية العام', 'Final'), r.final, soFar(r.final))}</div>
    <h3 style="margin-top:14px">${L('Week by week', 'أسبوعاً بأسبوع', 'Semaine par semaine')}</h3><div class="pweeks">${strip}</div>
    <p class="hint">▮ ${L('attendance', 'الحضور', 'présence')} · ● ${L('taking part in live classes', 'المشاركة في الحصص المباشرة', 'participation en direct')}${streak >= 2 ? ` · 🔥 <b>${streak} ${L('weeks in a row with full attendance', 'أسابيع متتالية بحضور كامل', 'semaines de suite à 100 %')}</b>` : ''}</p>
    ${done.length ? `<div class="chips">${done.map(q => `<span class="chip ${toneCls(PT.pctOf(q.present, q.total))}">${qName(q.n)}: ${PT.pctOf(q.present, q.total)}%${q.pavg === null ? '' : ' · 🙋 ' + Math.round(q.pavg / 10 * 10) / 10 + '/10'}</span>`).join('')}</div>` : ''}
    <p class="hint">${L('Teachers note attendance in every class. In live classes they also note joining on time, camera, taking part, following the class rules and focus, and give a participation score. You see the final score only. Pathways does not analyse video or faces.', 'يسجّل المعلمون الحضور في كل حصة، وفي الحصص المباشرة يسجّلون أيضاً الدخول في الموعد والكاميرا والمشاركة واتباع قواعد الحصة والتركيز، ويضعون درجة مشاركة. ترى الدرجة النهائية فقط. لا يحلّل Pathways الفيديو أو الوجوه.', 'Les enseignants notent la présence ; en direct aussi la ponctualité, la caméra, la participation, les règles et la concentration. Vous ne voyez que la note finale. Pathways n’analyse ni vidéo ni visages.')}</p></div>`;
}
// Staff: one class in one course, one period at a time (Attendance page).
let rollPick = 'week', rollShow = false;
function classRollPanel(c) {
  if (!partOn() || !c) return '';
  const P = rollPeriodsFor(), opts = [['week', L('This week', 'هذا الأسبوع', 'Cette semaine')], ...P.quarters.filter(q => q.started).map(q => [q.key, qName(q.n)]), ['mid', L('Mid-term', 'منتصف العام', 'Mi-parcours')], ['final', L('Final', 'نهاية العام', 'Final')]];
  if (!opts.find(o => o[0] === rollPick)) rollPick = 'week';
  const p = rollPick === 'week' ? P.week : rollPick === 'mid' ? P.mid : rollPick === 'final' ? P.final : P.quarters.find(q => q.key === rollPick);
  const head = `<div class="row space"><h2 style="margin:0">📊 ${L('Attendance and taking part', 'الحضور والمشاركة', 'Présence et participation')}</h2><div class="tabs" style="margin:0">${opts.map(([k, l]) => `<button class="${rollPick === k ? 'active' : ''}" onclick="setRoll('${k}')">${esc(l)}</button>`).join('')}</div></div>
    <p class="hint">${fmtDate(p.from)} – ${fmtDate(p.to)}${soFar(p) ? ' · ' + soFar(p) : ''}${P.custom ? '' : ' · ' + L('Quarters: Sept to June until the school sets its own dates in School settings.', 'الأرباع: من سبتمبر إلى يونيو حتى تضع المدرسة مواعيدها في إعدادات المدرسة.', 'Trimestres de septembre à juin tant que l’école n’a pas fixé ses dates.')}</p>`;
  if (!rollShow) return `<div class="panel proll" style="margin-top:14px">${head}<button class="secondary" onclick="showRoll()">${L('Show the class summary', 'عرض ملخّص الفصل', 'Afficher le résumé')}</button></div>`;
  const roster = rosterFor(c.grade, c.class);
  const rows = roster.map(s => { const key = `c:${c.id}:${s.id}:${p.key}:${p.from}`, r = rollCache[key];
    if (!r && !rollBusy[key]) rollOne(key, [F.where('courseId', '==', c.id), F.where('studentId', '==', s.id)], p);
    if (!r) return `<tr><td>${esc(s.name)}</td><td colspan="2" class="hint">${t('loading')}</td></tr>`;
    if (r.error) return `<tr><td>${esc(s.name)}</td><td colspan="2" class="hint">${t('loadErr')}</td></tr>`;
    const ap = PT.pctOf(r.present, r.total), pp = r.pavg === null ? null : Math.round(r.pavg);
    return `<tr><td><b>${esc(s.name)}</b></td><td><span class="row" style="gap:8px">${ring(ap)}<span>${r.total ? `${r.present}/${r.total}` : '—'}</span></span></td><td><span class="ptpart ${toneCls(pp)}">🙋 ${pp === null ? '—' : Math.round(r.pavg / 10 * 10) / 10 + '/10'}</span> <span class="hint">${r.pn || 0} ${L('live', 'مباشرة', 'en direct')}</span></td></tr>`; }).join('');
  return `<div class="panel proll" style="margin-top:14px">${head}<div class="scroll"><table><thead><tr><th>${t('name')}</th><th>${navLabel('attendance')}</th><th>${L('Taking part (live classes)', 'المشاركة (الحصص المباشرة)', 'Participation (en direct)')}</th></tr></thead><tbody>${rows || `<tr><td colspan="3" class="empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</td></tr>`}</tbody></table></div></div>`;
}
async function rollOne(key, base, p) {
  rollBusy[key] = true;
  try { rollCache[key] = { at: Date.now(), ...(await rollPeriod(base, p)) }; } catch (e) { console.warn(e); rollCache[key] = { at: Date.now(), error: true }; }
  rollBusy[key] = false; softRender();
}
function setRoll(k) { rollPick = k; render(); }
function showRoll() { rollShow = true; render(); }

/* ---------- the school's quarters (School settings) ---------- */
function calendarPanel() {
  const own = PT.cleanCalendar(school && school.calendar), q = (own || PT.defaultCalendar(localToday())).q;
  return `<div class="panel"><h2>🗓 ${L('School year: quarters', 'العام الدراسي: الأرباع', 'Année scolaire : trimestres')}</h2>
  <p class="hint">${L('Attendance and participation add up by week, by quarter, at mid-term (quarters 1 and 2) and at the end of the year (all four). Set your own dates; until then Pathways uses September to June.', 'يُجمع الحضور والمشاركة أسبوعياً وفي كل ربع وفي منتصف العام (الربعان ١ و٢) وفي نهاية العام (الأرباع الأربعة). ضعي مواعيد مدرستك، وحتى ذلك يستخدم Pathways الفترة من سبتمبر إلى يونيو.', 'La présence et la participation s’additionnent par semaine, trimestre, mi-parcours (T1 et T2) et fin d’année. Fixez vos dates ; sinon septembre à juin.')}</p>
  ${q.map((x, i) => `<div class="formgrid">${formInput(qName(i + 1) + ' · ' + L('from', 'من', 'du'), 'calF' + i, x.from, 'date')}${formInput(L('to', 'إلى', 'au'), 'calT' + i, x.to, 'date')}</div>`).join('')}
  <button onclick="saveCalendar()">${t('save')}</button>${own ? '' : ` <span class="hint">${L('Not saved yet: these are the default dates.', 'لم تُحفظ بعد: هذه المواعيد الافتراضية.', 'Pas encore enregistré : dates par défaut.')}</span>`}</div>`;
}
async function saveCalendar() {
  const cal = PT.cleanCalendar({ q: [0, 1, 2, 3].map(i => ({ from: val('calF' + i), to: val('calT' + i) })) });
  if (!cal) return notify(L('Each quarter needs a start and an end, in order, without overlapping.', 'يحتاج كل ربع إلى بداية ونهاية، بالترتيب ومن غير تداخل.', 'Chaque trimestre a un début et une fin, dans l’ordre, sans chevauchement.'));
  if (await guard(() => F.updateDoc(F.doc(fb.fs, 'schools', sid()), { calendar: cal }))) { school = { ...school, calendar: cal }; rollCache = {}; notify(t('saved')); render(); }
}
// Report cards: quick buttons for each quarter, mid-term and final.
function rcPeriodChips() {
  const full = PT.cleanCalendar(school && school.calendar) || PT.defaultCalendar(localToday());
  const items = [...full.q.map((x, i) => [qName(i + 1), x.from, x.to]), [L('Mid-term', 'منتصف العام', 'Mi-parcours'), full.q[0].from, full.q[1].to], [L('Final', 'نهاية العام', 'Final'), full.q[0].from, full.q[3].to]];
  return `<div class="chips" style="margin:0 0 10px">${items.map(([n, f, to]) => `<button type="button" class="chip${rcFrom === f && rcTo === (to > localToday() ? localToday() : to) ? ' on' : ''}" onclick="rcPick('${esc(n)}','${f}','${to}')">${esc(n)}</button>`).join('')}</div>`;
}
function rcPick(n, f, to) { rcTerm = n; rcFrom = f; rcTo = to > localToday() ? localToday() : to; rcData = null; render(); loadReportCards(); }

/* Reminders while the app is open (closed-app push needs the paid plan's server). */
let remindTimer = null; const reminded = new Set();
async function enableReminders() {
  if (!('Notification' in window)) return notify(L('This browser can’t show reminders. Use “Add to my phone calendar” instead.', 'هذا المتصفح لا يعرض التنبيهات. استخدمي «إضافة إلى تقويم هاتفي».', 'Ce navigateur ne peut pas afficher de rappels. Utilisez l’agenda.'));
  const p = await Notification.requestPermission();
  try { localStorage.setItem('roots-remind', p === 'granted' ? '1' : '0'); } catch (e) {}
  if (p === 'granted') { startReminders(); notify(L('Reminders are on. You’ll get an alert 10 minutes before each class while Pathways LMS is open. For alerts when it’s closed, also tap “Add to my phone calendar”.', 'التنبيهات مفعّلة: يصلك تنبيه قبل كل حصة بـ١٠ دقائق أثناء فتح Pathways LMS. وللتنبيه وهو مغلق اضغطي أيضاً «إضافة إلى تقويم هاتفي».', 'Rappels activés pendant que Pathways LMS est ouvert. Ajoutez aussi les cours à votre agenda.')); }
  else notify(L('Reminders are blocked in this browser’s settings.', 'التنبيهات محظورة في إعدادات المتصفح.', 'Les rappels sont bloqués dans le navigateur.'));
}
function startReminders() {
  if (remindTimer) return;
  const tick = () => {
    if (!me || !(window.Notification && Notification.permission === 'granted')) return;
    const d = localToday();
    slotsOn(d).forEach(x => { const { s } = slotTimes(x, d), left = s.getTime() - Date.now(), k = x.id + d;
      if (left <= 10 * 6e4 && left > -5 * 6e4 && !reminded.has(k)) { reminded.add(k);
        const title = `${ttTitle(x)} · ${fmtTime(x.start)}`, body = x.mode === 'room' ? (x.room || L('In school', 'في المدرسة', 'En classe')) : L('Your live class starts soon. Open Pathways LMS to join.', 'حصتك المباشرة تبدأ قريباً. افتح Pathways LMS للدخول.', 'Votre cours commence bientôt.');
        const show = r => r && r.showNotification ? r.showNotification(title, { body, icon: 'icons/roots-sprout.svg', tag: k }) : new Notification(title, { body });
        if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(show).catch(() => new Notification(title, { body })); else show(null);
        softRender(); } });
  };
  remindTimer = setInterval(tick, 30000); tick();
}
function ttIcsLines(clean, list, feed) {
  const out = [], pad = n => String(n).padStart(2, '0'), BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  (list || ttAll()).forEach(x => {
    const first = x.repeat === 'once' ? x.date : (() => { const b = new Date((x.from || localToday()) + 'T12:00:00'); for (let i = 0; i < 7; i++) { if ((x.days || []).includes(b.getDay())) break; b.setDate(b.getDate() + 1); } return ymd(b); })();
    if (!first) return;
    const { s, e } = slotTimes(x, first), f = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
    const tz = feed ? (() => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(z || '') ? z : ''; } catch (e) { return ''; } })() : '';
    out.push('BEGIN:VEVENT', 'UID:tt-' + x.id + '@pathways-lms', (tz ? 'DTSTART;TZID=' + tz + ':' : 'DTSTART:') + f(s), (tz ? 'DTEND;TZID=' + tz + ':' : 'DTEND:') + f(e), 'SUMMARY:' + clean(ttTitle(x)), 'DESCRIPTION:' + clean((x.mode === 'online' ? L('Join from Pathways LMS > Timetable', 'الدخول من Pathways LMS > الجدول', 'Rejoindre depuis Pathways LMS') : (x.room || '')) + (x.link && !feed ? ' ' + x.link : '')));
    if (feed) out.push('URL:https://app.pathwayslearn.com/'); else if (x.link) out.push('URL:' + x.link);
    if (x.repeat !== 'once' && (x.days || []).length) out.push('RRULE:FREQ=WEEKLY;BYDAY=' + x.days.map(i => BY[i]).join(',') + (x.until ? ';UNTIL=' + x.until.replace(/-/g, '') + 'T235959' + (feed ? 'Z' : '') : ''));
    out.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + clean(ttTitle(x)), 'TRIGGER:-PT10M', 'END:VALARM', 'END:VEVENT');
  });
  return out;
}
function todayClasses() {
  const d = localToday(), sl = slotsOn(d); if (!sl.length) return '';
  return `<div class="panel"><h2>${L('Today’s classes', 'حصص اليوم', 'Cours du jour')}</h2>${sl.map(x => { const st = slotState(x, d); return `<div class="mini row space"><span><b>${fmtTime(x.start)}</b> ${x.mode === 'room' ? '🏫' : '🎥'} ${esc(ttTitle(x))}</span>${st === 'live' || st === 'soon' ? joinButton(x, d, st) : st === 'over' ? `<span class="hint">✓</span>` : ''}</div>`; }).join('')}<p><a href="#" onclick="go('timetable');return false">${ttLabel()} →</a></p></div>`;
}

/* ---------- class recordings (the school owns the video account; Pathways LMS keeps the links) ---------- */
let S_rec = [], recKey = '';
function ensureRecSub() {
  const k = [me.role, me.grade, me.class].join('|'); if (k === recKey) return; recKey = k;
  const q = canTeach() ? F.query(scol('recordings'), F.orderBy('date', 'desc'), F.limit(100))
    : F.query(scol('recordings'), F.where('grade', '==', me.grade), F.where('class', '==', me.class), F.orderBy('date', 'desc'), F.limit(60));
  viewSub(q, s => { S_rec = list(s); });
}
const myRecs = () => isTeacher() ? S_rec.filter(r => r.teacherId === uid() || myCourses().some(c => c.id === r.courseId)) : canTeach() ? filtered(S_rec) : S_rec;
const recFor = (ttId, d) => S_rec.find(r => r.id === `${ttId}_${d}`);
const driveId = u => { const m = String(u || '').match(/drive\.google\.com\/(?:file\/d\/|open\?id=|uc\?(?:export=download&)?id=)([\w-]{20,})/); return m ? m[1] : ''; };
function recButtons(r) {
  const did = driveId(r.link);
  return `<button class="tablebtn" onclick="watchRec('${esc(r.id)}')">▶ ${L('Watch recording', 'شاهد التسجيل', 'Voir l’enregistrement')}</button><a class="dlbtn" href="${esc(did ? `https://drive.google.com/uc?export=download&id=${did}` : r.link)}" target="_blank" rel="noopener">⤓ ${L('Download', 'تحميل', 'Télécharger')}</a>`;
}
function slotRecording(x, d, st) {
  if (x.mode === 'room') return '';
  const r = recFor(x.id, d);
  if (r) return recButtons(r);
  if (canTeach() && (st === 'over' || st === 'live')) return `<button class="tablebtn secondary" onclick="addRec('${esc(x.id)}','${d}')">＋ ${L('Recording', 'التسجيل', 'Enregistrement')}</button>`;
  return '';
}
function addRec(ttId, d) {
  const x = (S.timetable || []).find(y => y.id === ttId); if (!x) return; const r = recFor(ttId, d);
  modal(`<h2>${L('Class recording', 'تسجيل الحصة', 'Enregistrement du cours')}</h2><p class="hint">${esc(ttTitle(x))} · ${fmtDate(d)} · ${esc(x.grade)} ${esc(x.class)}</p>
  ${formInput(L('Recording link', 'رابط التسجيل', 'Lien de l’enregistrement'), 'recLink', r ? r.link : '', 'url', 'placeholder="https://"')}
  <ol class="hint steps">${[L('In Meet, the recording saves to your school Google Drive, in the “Meet Recordings” folder. Google also emails you the link.', 'يُحفظ تسجيل Meet في Google Drive المدرسي في مجلد «Meet Recordings»، ويصلك الرابط بالبريد أيضاً.', 'L’enregistrement Meet est dans votre Drive d’école, dossier « Meet Recordings ».'),
  L('In Drive, open Share on the video and set General access so the class can view it (for example, everyone at the school with the link).', 'في Drive اضغطي «مشاركة» على الفيديو واجعلي الوصول العام يسمح للفصل بالمشاهدة (مثلاً: كل من في المدرسة لديه الرابط).', 'Dans Drive, Partager › Accès général : la classe peut voir la vidéo.'),
  L('Copy the link and paste it here. Students and parents can then watch it in Pathways LMS and download it; the file stays in the school’s Drive.', 'انسخي الرابط والصقيه هنا، فيتمكن الطلاب والأهل من مشاهدته في Pathways LMS وتحميله، ويبقى الملف في Drive المدرسة.', 'Copiez le lien ici : la classe le voit dans Pathways LMS et peut le télécharger ; le fichier reste dans le Drive de l’école.')].map(x => `<li>${x}</li>`).join('')}</ol>
  <div class="row"><button onclick="saveRec('${esc(ttId)}','${d}')">${t('save')}</button>${r ? `<button class="warn" onclick="deleteRec('${esc(r.id)}')">${L('Remove', 'إزالة', 'Retirer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveRec(ttId, d) {
  const x = (S.timetable || []).find(y => y.id === ttId); if (!x) return;
  const link = val('recLink').trim();
  if (!/^https:\/\/[^\s]+$/.test(link)) return notify(L('Paste a link that starts with https://', 'الصقي رابطاً يبدأ بـ https://', 'Collez un lien https://'));
  closeModal();
  if (await guard(() => F.setDoc(sdoc('recordings', `${ttId}_${d}`), { ttId, courseId: x.courseId, grade: x.grade, class: x.class, date: d, title: ttTitle(x).slice(0, 160), link: link.slice(0, 500), teacherId: x.teacherId || uid(), teacherName: x.teacherName || '', addedBy: uid(), updatedAt: F.serverTimestamp() }))) notify(L('Saved. Students and parents in this class can now watch and download it.', 'تم الحفظ. يمكن لطلاب الفصل وأهلهم الآن المشاهدة والتحميل.', 'Enregistré. La classe peut le voir et le télécharger.'));
}
function deleteRec(id) { closeModal(); ask(L('Remove this recording link from Pathways LMS? The video stays in the school’s account.', 'إزالة رابط التسجيل من Pathways LMS؟ يبقى الفيديو في حساب المدرسة.', 'Retirer ce lien ? La vidéo reste sur le compte de l’école.'), () => guard(() => F.deleteDoc(sdoc('recordings', id)))); }
function watchRec(id) {
  const r = S_rec.find(y => y.id === id); if (!r) return; const did = driveId(r.link);
  modal(`<h2>${esc(r.title || '')}</h2><p class="hint">${fmtDate(r.date)} · ${esc(r.grade)} ${esc(r.class)} · ${esc(r.teacherName || '')}</p>
  ${did ? `<div class="vidwrap"><iframe src="https://drive.google.com/file/d/${did}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe></div>` : `<p>${L('This recording opens on the school’s video account.', 'يفتح هذا التسجيل على حساب الفيديو الخاص بالمدرسة.', 'Cet enregistrement s’ouvre sur le compte vidéo de l’école.')}</p><p><a class="dlbtn big" href="${esc(r.link)}" target="_blank" rel="noopener">▶ ${L('Open recording', 'افتح التسجيل', 'Ouvrir')}</a></p>`}
  <div class="row">${recButtons(r).replace(/<button[^>]*watchRec[^>]*>.*?<\/button>/, '')}${canTeach() && r.ttId ? `<button class="secondary" onclick="openParticipation('${esc(r.ttId)}','${esc(r.date)}','${esc(r.id)}')">🙋 ${L('Score participation from this recording', 'تقييم المشاركة من هذا التسجيل', 'Noter la participation avec cet enregistrement')}</button>` : ''}<button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
function meetGuide() {
  const st = [
    [L('Get Google Workspace for Education for the school', 'احصلي على Google Workspace for Education للمدرسة', 'Obtenir Google Workspace for Education'), L('Apply at edu.google.com with the school’s own web address. The base edition (Education Fundamentals) is free for eligible schools.', 'قدّمي على edu.google.com باسم نطاق المدرسة. النسخة الأساسية (Education Fundamentals) مجانية للمدارس المؤهلة.', 'Inscription sur edu.google.com avec le domaine de l’école. L’édition Fundamentals est gratuite pour les écoles éligibles.')],
    [L('Create a school Google account for each teacher', 'أنشئي حساب Google مدرسياً لكل معلم', 'Créer un compte Google par enseignant'), L('Admin console › Users. The school owns these accounts and everything saved in them.', 'وحدة تحكم المشرف › المستخدمون. المدرسة تملك هذه الحسابات وكل ما يُحفظ فيها.', 'Console d’administration › Utilisateurs. L’école possède ces comptes.')],
    [L('Add recording for teachers who teach live', 'فعّلي التسجيل للمعلمين الذين يدرّسون مباشرة', 'Ajouter l’enregistrement'), L('Buy the Teaching and Learning add-on for those teachers (Google lists it at about $60 a year per teacher), then Admin console › Apps › Google Meet › Meet video settings › turn Recording on.', 'اشتري إضافة Teaching and Learning لهؤلاء المعلمين (حوالي ٦٠ دولاراً سنوياً لكل معلم حسب Google)، ثم وحدة التحكم › التطبيقات › Google Meet › إعدادات الفيديو › فعّلي التسجيل.', 'Acheter le module Teaching and Learning (environ 60 $ par an et par enseignant), puis activer l’enregistrement dans Meet.')],
    [L('Teachers schedule classes in Pathways LMS', 'المعلمون يجدولون الحصص في Pathways LMS', 'Les enseignants planifient dans Pathways LMS'), L('Timetable › Schedule a class › New Google Meet link. In class they press Record in Meet, then add the recording link with ＋ Recording.', 'الجدول › جدولة حصة › رابط Google Meet جديد. وأثناء الحصة يضغطون «تسجيل» في Meet، ثم يضيفون الرابط بزر «＋ التسجيل».', 'Emploi du temps › Planifier › Nouveau lien Meet, puis Enregistrer dans Meet et ＋ Enregistrement.')],
    [L('If a teacher leaves', 'إذا غادر معلم', 'Si un enseignant part'), L('Before deleting the account, use Admin console › Data transfer to move their Drive files, including recordings, to another school account.', 'قبل حذف حسابه استخدمي وحدة التحكم › نقل البيانات لنقل ملفاته ومنها التسجيلات إلى حساب مدرسي آخر.', 'Avant de supprimer le compte, transférez ses fichiers Drive à un autre compte de l’école.')]];
  return `<details class="panel guide"><summary>🎓 ${L('Set up recorded live classes with Google Workspace for Education', 'إعداد الحصص المسجّلة مع Google Workspace for Education', 'Configurer les cours enregistrés avec Google Workspace for Education')}</summary><ol>${st.map(([a, b]) => `<li><b>${a}</b><div class="hint">${b}</div></li>`).join('')}</ol></details>`;
}
function recordingsPage() {
  ensureRecSub();
  const rs = myRecs();
  return (isAdmin() ? meetGuide() : '') + viewTitle(L('Recordings', 'التسجيلات', 'Enregistrements'), canTeach() ? L('Every recorded class. The school’s video account owns the files; teachers, students and parents can watch and download their own classes.', 'كل الحصص المسجّلة. الملفات ملك حساب الفيديو الخاص بالمدرسة، ويمكن للمعلمين والطلاب والأهل مشاهدة وتحميل حصصهم.', 'Tous les cours enregistrés. Les fichiers appartiennent au compte de l’école.') : L('Recorded classes to watch again or download', 'الحصص المسجّلة للمشاهدة أو التحميل', 'Cours enregistrés à revoir ou télécharger'))
    + (rs.length ? `<div class="panel">${rs.map(r => `<div class="ttslot"><span class="tttime">${esc(new Date(r.date + 'T12:00:00').toLocaleDateString(lang, { day: 'numeric', month: 'short' }))}</span><div class="ttbody"><b>🎥 ${esc(r.title || '')}</b><div class="hint">${esc(r.grade)} ${esc(r.class)} · ${esc(r.teacherName || '')}</div></div><div class="row">${recButtons(r)}${canTeach() && r.ttId ? `<button class="tablebtn secondary" onclick="openParticipation('${esc(r.ttId)}','${esc(r.date)}','${esc(r.id)}')">🙋 ${L('Participation', 'المشاركة', 'Participation')}</button>` : ''}</div></div>`).join('')}</div>`
      : `<div class="panel empty">${canTeach() ? L('No recordings yet. After a live class, open Timetable and tap “＋ Recording” on that class to add its link.', 'لا توجد تسجيلات بعد. بعد الحصة المباشرة افتحي «الجدول» واضغطي «＋ التسجيل» على الحصة لإضافة رابطها.', 'Aucun enregistrement. Après un cours, ouvrez l’emploi du temps et touchez « ＋ Enregistrement ».') : L('No recordings yet.', 'لا توجد تسجيلات بعد.', 'Aucun enregistrement.')}</div>`);
}

/* ---------- school building: offices and rooms with who's in (an original Roots floor plan; video opens in Google Meet) ---------- */
let S_rooms = [], S_pres = [], roomKey = '', myRoom = null, presTimer = null, roomFilter = 'all', roomArrange = false;
const ROOM_KINDS = { office: '🚪', staff: '☕', classroom: '🏫', library: '📚', study: '🌱', help: '🙋', meeting: '🤝' };
// Playful Pathways colours: Roots green, watermelon, lemon, sky, lavender, orange, teal, pink, and the older greens and coral.
const ROOM_COLORS = ['#2f8f5b', '#e06470', '#f5c518', '#3d8bd9', '#8b6cd8', '#f08a3c', '#22a39a', '#ef8fa0', '#e0705a', '#5a9f68', '#2f5a37'];
const KIND_COLOR = { office: '#e06470', staff: '#f08a3c', classroom: '#3d8bd9', library: '#8b6cd8', study: '#2f8f5b', help: '#f5c518', meeting: '#22a39a' };
// Rooms saved before colours were chosen on purpose all came out Roots green; they now take their kind's colour.
const roomColor = r => r.color && ROOM_COLORS.includes(r.color) && (r.color !== '#2f8f5b' || r.colorSet) ? r.color : KIND_COLOR[r.kind] || '#2f8f5b';
// Text colour that reads clearly on a colour (white or a dark ink, whichever has more contrast).
function inkOn(c) {
  const n = parseInt(String(c || '').slice(1), 16); if (isNaN(n)) return '#fff';
  const lum = [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [.2126, .7152, .0722][i], 0);
  return 1.05 / (lum + .05) >= (lum + .05) / .066 ? '#fff' : '#2b2300';
}
const AV_COLORS = ['#2f8f5b', '#e06470', '#3d8bd9', '#8b6cd8', '#f08a3c', '#22a39a', '#c2416b', '#2f5a37'];
const avColor = n => { let h = 0; for (const ch of String(n || '')) h = (h * 31 + ch.codePointAt(0)) >>> 0; return AV_COLORS[h % AV_COLORS.length]; };
const avatarBubble = (name, cls = '') => { const c = avColor(name); return `<span class="avatar ${cls}" style="--rc:${c};color:${inkOn(c)}" title="${esc(name)}">${esc(initials(name))}</span>`; };
const KIND_NAME = k => ({ office: L('Office', 'مكتب', 'Bureau'), staff: L('Staff room', 'غرفة المعلمين', 'Salle des profs'), classroom: L('Classroom', 'فصل', 'Classe'), library: L('Library', 'المكتبة', 'Bibliothèque'), study: L('Study hall', 'قاعة مذاكرة', 'Salle d’étude'), help: L('Help desk', 'مكتب المساعدة', 'Accueil'), meeting: L('Meeting room', 'غرفة اجتماعات', 'Réunion') }[k] || k);
const PRES_FRESH = 12 * 6e4; // someone counts as "in" for 12 minutes after their last check-in
function ensureRoomSub() {
  if (roomKey === 'on') return; roomKey = 'on';
  viewSub(F.query(scol('rooms'), F.limit(60)), s => { S_rooms = list(s); });
  viewSub(F.query(scol('presence'), F.limit(300)), s => { S_pres = list(s); });
}
const canSeeRoom = r => r.audience === 'all' || canTeach() || (r.audience === 'students' && me && me.role === 'student');
const peopleIn = id => S_pres.filter(p => p.room === id && p.at && (Date.now() - (p.at.toMillis ? p.at.toMillis() : 0)) < PRES_FRESH);
const initials = n => String(n || '?').replace(/\(.*?\)/g, ' ').split(/\s+/).map(w => w.replace(/[^\p{L}]/gu, '')).filter(w => w && !/^(ustadh|ustadha|mr|mrs|ms|dr|sheikh)$/i.test(w)).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const doorInfo = st => ({ open: ['🟢', L('Open', 'مفتوح', 'Ouvert')], busy: ['✋', L('Busy', 'مشغول', 'Occupé')], away: ['🌙', L('Away', 'غير موجود', 'Absent')] }[st] || ['🟢', L('Open', 'مفتوح', 'Ouvert')]);
const statusPill = st => { const [i, tx] = doorInfo(st || 'open'); return `<span class="door doorsign ${esc(st || 'open')}"><span aria-hidden="true">${i}</span> ${tx}</span>`; };
const canEditRoom = r => r.ownerId === uid() || isAdmin();
// Work to mark, leaving out hand-ins for assignments that were deleted.
const markable = () => (S.toMark || []).filter(x => (S.assignments || []).some(a => a.id === x.assignmentId));
function ownerTasks(r) {
  if (r.ownerId !== uid()) return '';
  { const mine = S_rooms.filter(x => x.ownerId === uid()), home = mine.find(x => x.kind === 'office') || mine[0]; if (home && home.id !== r.id) return ''; }
  const d = localToday(), items = [];
  const waiting = peopleIn(r.id).filter(p => p.id !== uid());
  if (waiting.length) items.push(['👋', `${waiting.length} ${L('in your room', 'في غرفتك', 'dans votre salle')}: ${waiting.map(p => p.name).join(L(', ', '، ', ', '))}`, '']);
  const notes = (S_knocksIn || []).filter(x => x.status === 'message').length;
  if (notes) items.push(['✉', `${notes} ${notes === 1 ? L('message at your door', 'رسالة على بابك', 'message à votre porte') : L('messages at your door', 'رسائل على بابك', 'messages à votre porte')}`, 'doorNotes()']);
  if (isTeacher() && markable().length) items.push(['📝', `${markable().length} ${L('to mark', 'للتصحيح', 'à corriger')}`, "go('home')"]);
  if (unreadCount()) items.push(['✉', `${unreadCount()} ${unreadCount() === 1 ? L('unread message', 'رسالة غير مقروءة', 'message non lu') : L('unread messages', 'رسائل غير مقروءة', 'messages non lus')}`, "go('inbox')"]);
  if (isAdmin()) { const w = (S.users || []).filter(u => !u.approved).length; if (w) items.push(['👤', `${w} ${L('waiting for approval', 'بانتظار الاعتماد', 'en attente')}`, "go('members')"]); }
  const mine = slotsOn(d).filter(x => x.teacherId === uid() || isAdmin() || teachesCourse(S.courses.find(c => c.id === x.courseId)));
  const next = mine.find(x => slotState(x, d) !== 'over');
  if (next) items.push(['🗓', `${L('Next class', 'الحصة القادمة', 'Prochain cours')}: ${fmtTime(next.start)} · ${ttTitle(next)}`, "go('timetable')"]);
  const noRec = mine.filter(x => x.mode !== 'room' && slotState(x, d) === 'over' && !S_rec.find(q => q.id === `${x.id}_${d}`)).length;
  if (noRec) items.push(['🎥', `${noRec} ${noRec === 1 ? L('class recording to add', 'تسجيل حصة لم يُضف', 'enregistrement à ajouter') : L('class recordings to add', 'تسجيلات حصص لم تُضف', 'enregistrements à ajouter')}`, "go('timetable')"]);
  return `<div class="ownertasks"><div class="otitle">${L('Your tasks', 'مهامك', 'Vos tâches')} <span class="hint">· ${L('only you see this', 'تظهر لك وحدك', 'visible par vous seul')}</span></div>${items.map(([i, tx, go]) => `<div class="otask" ${go ? `onclick="${go}" role="button"` : ''}><span>${i}</span><span>${esc(tx)}</span></div>`).join('') || `<div class="hint">✓ ${L('Nothing waiting', 'لا شيء بانتظارك', 'Rien en attente')}</div>`}</div>`;
}
const ROOM_GROUPS = () => [['all', '✨', L('All rooms', 'كل الغرف', 'Toutes')], ['open', '🟢', L('Open now', 'مفتوحة الآن', 'Ouvertes')], ['office', '🚪', L('Offices', 'المكاتب', 'Bureaux')], ['classroom', '🏫', L('Classrooms', 'الفصول', 'Classes')], ['study', '📚', L('Library and study', 'المكتبة والمذاكرة', 'Bibliothèque et étude')], ['staff', '☕', L('Staff and meetings', 'المعلمون والاجتماعات', 'Personnel et réunions')], ['help', '🙋', L('Help desk', 'مكتب المساعدة', 'Accueil')]];
const inGroup = (r, g) => g === 'all' || (g === 'open' ? (r.status || 'open') === 'open' : g === 'study' ? ['library', 'study'].includes(r.kind) : g === 'staff' ? ['staff', 'meeting'].includes(r.kind) : r.kind === g);
const shelfCount = r => r.shelf ? r.shelf.split('\n').filter(x => x.trim()).length : 0;
const BOOK_COLORS = ['#e06470', '#f5c518', '#3d8bd9', '#8b6cd8', '#2f8f5b', '#f08a3c'];
function roomTile(r, arranging) {
  const ppl = peopleIn(r.id), mine = canEditRoom(r), inHere = myRoom === r.id, st = r.status || 'open', col = roomColor(r), n = shelfCount(r);
  const [di, dtx] = doorInfo(st);
  const canWalk = !inHere && !(st === 'away' && !mine);
  // where the "you" marker can be dropped: any room the person may walk into or knock on
  const dropMe = !arranging && canWalk ? ` data-drop="me" data-target="${esc(r.id)}" data-label="${esc(r.name)}"` : '';
  const sort = arranging ? ` data-sort="rooms" data-id="${esc(r.id)}" data-label="${esc(r.name)}"${mine ? '' : ' data-drag-off="1"'}` : '';
  const files = !arranging && mine ? ` data-files="shelf" data-target="${esc(r.id)}"` : '';
  const door = mine && !arranging ? `<button type="button" class="btnx doorsign ${esc(st)}" onclick="cycleDoor('${esc(r.id)}')" aria-label="${L('Door', 'الباب', 'Porte')}: ${dtx}. ${L('Tap to change', 'اضغط للتغيير', 'Toucher pour changer')}" title="${L('Tap to change the door sign', 'اضغط لتغيير لافتة الباب', 'Toucher pour changer la porte')}"><span aria-hidden="true">${di}</span> ${dtx}</button>` : `<span class="doorsign ${esc(st)}"><span aria-hidden="true">${di}</span> ${dtx}</span>`;
  const shown = ppl.slice(0, 5), more = ppl.length - shown.length;
  return `<div class="room kind-${esc(r.kind || 'staff')} st-${esc(st)} ${inHere ? 'here' : ''}" style="--rc:${esc(col)};--ri:${inkOn(col)}"${dropMe}${sort}${files} role="group" aria-label="${esc(r.name)}">
    <div class="roomdoor"><span class="roomicon" aria-hidden="true">${ROOM_KINDS[r.kind] || '🚪'}</span><div class="roomname"><b>${esc(r.name)}</b><div class="hint">${esc(KIND_NAME(r.kind))} · ${r.audience === 'all' ? L('Everyone', 'الجميع', 'Tous') : r.audience === 'students' ? L('Students', 'الطلاب', 'Élèves') : L('Staff only', 'للمعلمين والإدارة', 'Personnel')}${r.ownerName ? ' · ' + esc(r.ownerName) : ''}</div></div>${door}</div>
    ${inHere ? `<span class="herepin">📍 ${L('You’re here', 'أنت هنا', 'Vous êtes ici')}</span>` : ''}
    ${arranging ? (mine ? `<div class="arrangebar"><span class="draghandle" data-handle="1" data-kbd-drag="1" tabindex="0" role="button" aria-label="${L('Move', 'تحريك', 'Déplacer')} ${esc(r.name)}: ${L('press Space, then the arrow keys', 'اضغط المسافة ثم الأسهم', 'Espace puis flèches')}">⠿</span><span class="hint grow">${L('Drag to a new place', 'اسحب إلى مكان جديد', 'Glissez ailleurs')}</span><button type="button" class="secondary tablebtn" onclick="nudgeRoom('${esc(r.id)}',-1)" aria-label="${L('Move earlier', 'تقديم', 'Avancer')}">${lang === 'ar' ? '→' : '←'}</button><button type="button" class="secondary tablebtn" onclick="nudgeRoom('${esc(r.id)}',1)" aria-label="${L('Move later', 'تأخير', 'Reculer')}">${lang === 'ar' ? '←' : '→'}</button></div>` : `<div class="hint">🔒 ${L('Only its owner or the school admin can move this room', 'ينقلها صاحبها أو إدارة المدرسة فقط', 'Seul son propriétaire ou l’admin peut la déplacer')}</div>`) : ownerTasks(r)}
    ${(r.shelf || r.courseId) && !arranging ? `<button type="button" class="btnx shelfbtn" onclick="openShelf('${esc(r.id)}')"><span class="books" aria-hidden="true">${Array.from({ length: Math.max(1, Math.min(n || 1, 6)) }, (_, i) => `<i style="--b:${BOOK_COLORS[i % 6]};--h:${18 + (i * 7) % 9}px"></i>`).join('')}</span><span>${L('Shelf', 'الرف', 'Étagère')}${n ? ` · ${n}` : ''}${r.courseTitle ? ` <span class="hint">+ ${esc(r.courseTitle)}</span>` : ''}</span></button>` : ''}
    ${!arranging && mine ? `<div class="dropfiles hint" aria-hidden="true">⇪ ${L('Drop files or links here for the shelf', 'أفلت الملفات أو الروابط هنا لتوضع على الرف', 'Déposez fichiers ou liens ici')}</div>` : ''}
    <div class="people" aria-label="${L('Who’s in', 'من بالداخل', 'Présents')}">${shown.map(p => avatarBubble(p.name, 'pop-in')).join('')}${more > 0 ? `<span class="avatar more">+${more}</span>` : ''}${ppl.length ? `<span class="hint">${ppl.length === 1 ? L('1 inside', 'شخص واحد بالداخل', '1 présent') : L(`${ppl.length} inside`, `${ppl.length} بالداخل`, `${ppl.length} présents`)}</span>` : `<span class="hint">${L('Empty for now. Be the first 👋', 'فارغة الآن. كن أول من يدخل 👋', 'Vide pour l’instant 👋')}</span>`}</div>
    ${arranging ? '' : `<div class="row roomacts">${inHere ? `<button class="secondary" onclick="leaveRoom()">${L('Leave', 'خروج', 'Sortir')}</button>${r.link ? `<a class="dlbtn" href="${esc(r.link)}" target="_blank" rel="noopener">🎥 ${L('Open video', 'افتح الفيديو', 'Vidéo')}</a>` : ''}`
      : st === 'away' && !mine ? `<span class="hint">${L('Come back later', 'عُد لاحقاً', 'Revenez plus tard')}</span>`
      : needsKnock(r) || (st === 'busy' && !mine) ? `<button onclick="knock('${esc(r.id)}')">✊ ${L('Knock', 'اطرق الباب', 'Frapper')}</button>` : `<button onclick="enterRoom('${esc(r.id)}')">→ ${L('Walk in', 'ادخل', 'Entrer')}</button>`}
      ${mine ? `<button class="tablebtn secondary" onclick="editRoom('${esc(r.id)}')">${t('edit')}</button>` : ''}</div>`}</div>`;
}
function officesPage() {
  ensureRecSub();
  ensureRoomSub();
  const all = S_rooms.filter(canSeeRoom).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name)));
  const arranging = roomArrange && all.some(canEditRoom) && all.length > 1;
  if (roomArrange && !arranging) roomArrange = false;
  const groups = ROOM_GROUPS().filter(([g]) => g === 'all' || all.some(r => inGroup(r, g)));
  if (!groups.some(([g]) => g === roomFilter) || arranging) roomFilter = 'all';
  const rooms = all.filter(r => inGroup(r, roomFilter));
  const here = myRoom ? all.find(r => r.id === myRoom) : null;
  const inside = new Set(S_pres.filter(p => p.at && (Date.now() - (p.at.toMillis ? p.at.toMillis() : 0)) < PRES_FRESH).map(p => p.id)).size;
  const tools = canTeach() ? `<div class="row"><button onclick="editRoom()">＋ ${L('Add a room', 'إضافة غرفة', 'Ajouter une salle')}</button>${!S_rooms.some(r => r.ownerId === uid() && r.kind === 'office') ? `<button class="secondary" onclick="editRoom(null,'office')">🚪 ${L('Open my office', 'افتح مكتبي', 'Ouvrir mon bureau')}</button>` : ''}${all.length > 1 && all.some(canEditRoom) ? `<button class="secondary" aria-pressed="${arranging}" onclick="toggleArrange()">${arranging ? '✓ ' + L('Done arranging', 'تم الترتيب', 'Terminer') : '↕ ' + L('Arrange rooms', 'رتّب الغرف', 'Organiser')}</button>` : ''}</div>` : '';
  return viewTitle(L('School building', 'مبنى المدرسة', 'Bâtiment'), L('Offices and rooms. See who’s in, walk in, and talk on video with one tap.', 'المكاتب والغرف: شاهد من بالداخل، وادخل، وتحدّث بالفيديو بلمسة.', 'Bureaux et salles : qui est là, entrer, parler en vidéo.'), tools)
    + (here ? `<div class="livebar"><div><b>📍 ${L('You’re in', 'أنت في', 'Vous êtes dans')} ${esc(here.name)}</b><div class="hint">${peopleIn(here.id).map(p => esc(p.name)).join(L(', ', '، ', ', ')) || '—'}</div></div><div class="row">${here.link ? `<a class="dlbtn big" href="${esc(here.link)}" target="_blank" rel="noopener">🎥 ${L('Open video', 'افتح الفيديو', 'Vidéo')}</a>` : ''}<button class="secondary" onclick="leaveRoom()">${L('Leave', 'خروج', 'Sortir')}</button></div></div>` : '')
    + (all.length ? `<div class="building">
      <div class="roof"><span class="sign">🏫 ${esc(school && school.name ? school.name : L('Our school', 'مدرستنا', 'Notre école'))}</span><span class="roofstats"><span>🚪 ${pl(all.length, L('room', 'غرفة', 'salle'), L('rooms', 'غرف', 'salles'))}</span><span>🙂 ${inside} ${L('inside now', 'بالداخل الآن', 'présents')}</span></span></div>
      ${arranging ? `<div class="notice arrangenote">↕ ${L('Drag a room by its ⠿ handle to a new place, or use the arrows. Everyone sees the new order.', 'اسحب الغرفة من المقبض ⠿ إلى مكان جديد، أو استخدم الأسهم. يرى الجميع الترتيب الجديد.', 'Glissez une salle par sa poignée ⠿, ou utilisez les flèches. Tout le monde voit le nouvel ordre.')}</div>`
        : `<div class="lobby">${me && me.approved ? `<span class="metoken" data-drag="me" data-id="me" data-home="${esc(myRoom || '')}" data-label="${L('You', 'أنت', 'Vous')}" data-handle="1" data-kbd-drag="1" tabindex="0" role="button" aria-label="${L('You. Press Space to pick yourself up, choose a room with the arrow keys, and press Space again to go in.', 'أنت. اضغط المسافة لتحمل نفسك، واختر غرفة بالأسهم، ثم اضغط المسافة مرة أخرى لتدخل.', 'Vous. Espace pour vous saisir, flèches pour choisir une salle, Espace pour entrer.')}">${avatarBubble(me.name || '?', 'me')}<span class="metxt">${L('You', 'أنت', 'Vous')}</span></span><span class="lobbytxt"><b>${L('Drag yourself into a room', 'اسحب نفسك إلى غرفة', 'Glissez-vous dans une salle')}</b><span class="hint">${L('or tap Walk in or Knock on any door', 'أو اضغط «ادخل» أو «اطرق الباب» على أي غرفة', 'ou touchez Entrer ou Frapper')}</span></span>` : ''}</div>
      ${groups.length > 2 ? `<div class="roomfilters" role="toolbar" aria-label="${L('Show rooms', 'عرض الغرف', 'Afficher')}">${groups.map(([g, i, tx]) => `<button type="button" class="chip ${roomFilter === g ? 'on' : ''}" aria-pressed="${roomFilter === g}" onclick="setRoomFilter('${g}')">${i} ${tx}${g === 'all' ? '' : ` <span class="cnt">${all.filter(r => inGroup(r, g)).length}</span>`}</button>`).join('')}</div>` : ''}`}
      <div class="floor">${rooms.map(r => roomTile(r, arranging)).join('') || `<div class="empty">${L('No rooms of this kind yet.', 'لا توجد غرف من هذا النوع بعد.', 'Aucune salle de ce type.')}</div>`}</div></div>`
      : `<div class="panel empty buildingempty"><div class="bigicon" aria-hidden="true">🏫</div>${canTeach() ? L('No rooms yet. Tap “Open my office” or “Add a room”, for example a staff room, a help desk or a study hall.', 'لا توجد غرف بعد. اضغطي «افتح مكتبي» أو «إضافة غرفة» مثل غرفة المعلمين أو مكتب المساعدة أو قاعة المذاكرة.', 'Aucune salle. Touchez « Ouvrir mon bureau » ou « Ajouter une salle ».') : L('No rooms are open yet.', 'لا توجد غرف مفتوحة بعد.', 'Aucune salle ouverte.')}</div>`)
    + `<p class="hint">${L('Each room keeps one Google Meet link, so walking in opens the same video room every time. Names show for 12 minutes after someone walks in while their Pathways LMS is open.', 'لكل غرفة رابط Google Meet ثابت، فيفتح الدخول غرفة الفيديو نفسها كل مرة. يظهر الاسم ١٢ دقيقة بعد الدخول طالما Pathways LMS مفتوح.', 'Chaque salle garde un lien Meet. Les noms restent 12 minutes tant que Pathways LMS est ouvert.')}</p>`;
}
function setRoomFilter(g) { roomFilter = g; render(); }
function toggleArrange() { roomArrange = !roomArrange; render(); }
// The door sign: open → busy → away → open. One small write, only when the owner taps it.
async function cycleDoor(id) {
  const r = S_rooms.find(x => x.id === id); if (!r || !canEditRoom(r)) return;
  const next = { open: 'busy', busy: 'away', away: 'open' }[r.status || 'open'];
  r.status = next; render();
  await guard(() => F.updateDoc(sdoc('rooms', id), { status: next, updatedAt: F.serverTimestamp() }));
}
// New room order. Only rooms whose place changed are written. The school admin renumbers the floor; an owner
// moving their own room writes that one room, placed between its new neighbours.
async function placeRooms(ids, moved) {
  const all = S_rooms.filter(canSeeRoom).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name)));
  const byId = Object.fromEntries(all.map(r => [r.id, r])), list2 = ids.map(i => byId[i]).filter(Boolean);
  const writes = [];
  if (isAdmin()) list2.forEach((r, i) => { if ((r.order || 0) !== i) { r.order = i; writes.push([r.id, i]); } });
  else {
    const i = list2.findIndex(r => r.id === moved), r = list2[i]; if (!r || !canEditRoom(r)) return;
    const prev = list2[i - 1], next = list2[i + 1], a = prev ? prev.order || 0 : (next ? (next.order || 0) - 2 : 0), b = next ? next.order || 0 : a + 2;
    const o = (a + b) / 2;
    if (prev && next && a === b) { notify(L('Ask the school admin to arrange the floor: these rooms share a place.', 'اطلب من إدارة المدرسة ترتيب الطابق: هذه الغرف في المكان نفسه.', 'Demandez à l’admin d’organiser l’étage.')); return render(); }
    r.order = o; writes.push([r.id, o]);
  }
  render();
  if (!writes.length) return;
  const res = await Promise.allSettled(writes.map(([id, o]) => F.updateDoc(sdoc('rooms', id), { order: o })));
  if (res.some(x => x.status === 'rejected')) notify(t('writeErr'));
}
function nudgeRoom(id, dir) {
  const ids = S_rooms.filter(canSeeRoom).sort((a, b) => (a.order || 0) - (b.order || 0) || String(a.name).localeCompare(String(b.name))).map(r => r.id);
  const i = ids.indexOf(id), j = i + dir; if (i < 0 || j < 0 || j >= ids.length) return;
  ids.splice(i, 1); ids.splice(j, 0, id); placeRooms(ids, id);
  setTimeout(() => { const el = document.querySelector(`[data-sort="rooms"][data-id="${CSS.escape(id)}"] .draghandle`); if (el) el.focus(); }, 60);
}
// Dropping "you" on a room: walk in, or knock where the door asks for it.
function dropMeIn(id) {
  const r = S_rooms.find(x => x.id === id); if (!r || myRoom === id) return;
  const mine = canEditRoom(r), st = r.status || 'open';
  if (st === 'away' && !mine) return notify(L(`${r.name} is away. Come back later.`, `${r.name} غير موجود. عُد لاحقاً.`, `${r.name} : absent.`));
  if (needsKnock(r) || (st === 'busy' && !mine)) return knock(id);
  enterRoom(id);
}
// Files or a link dropped on a room the person owns go onto its shelf.
async function dropOnShelf(files, id, el, url) {
  const r = S_rooms.find(x => x.id === id); if (!r || !canEditRoom(r)) return;
  const add = [];
  if (url) { const u = safeUrl(url); if (u && /^https:\/\//.test(u)) add.push(u); else return notify(L('Only links that start with https:// can go on a shelf.', 'يمكن وضع الروابط التي تبدأ بـ https:// فقط على الرف.', 'Seuls les liens https:// peuvent aller sur l’étagère.')); }
  for (const f of files || []) { notify('⏳ ' + L('Putting on the shelf', 'جارٍ الوضع على الرف', 'Ajout') + ': ' + f.name); const up = await uploadDbFile(f, 'school'); if (up) add.push(`${up.name.replace(/\|/g, ' ')} | file:${up.id}`); }
  if (!add.length) return;
  const shelf = [...String(r.shelf || '').split('\n').map(x => x.trim()).filter(Boolean), ...add].join('\n').slice(0, 4000);
  if (await guard(() => F.updateDoc(sdoc('rooms', id), { shelf, updatedAt: F.serverTimestamp() }))) { r.shelf = shelf; notify(L(`${pl(add.length, 'item', 'items')} added to the shelf in ${r.name}.`, `أضيف ${add.length} إلى رف ${r.name}.`, `${add.length} ajouté(s) à l’étagère de ${r.name}.`)); render(); }
}
/* Knock first: visitors ask to come in; the owner accepts and both join the room's call at once. */
let S_knocksIn = [], myKnock = null, knockUnsubs = [], knockKey = '', lastKnockSeen = '';
const needsKnock = r => r.knock !== false && r.kind === 'office' && r.ownerId !== uid();
function watchKnocks() {
  const k = me && me.approved ? uid() : ''; if (k === knockKey) return; knockKey = k;
  knockUnsubs.forEach(u => { try { u(); } catch (e) {} }); knockUnsubs = [];
  if (!k || !canTeach()) return;
  knockUnsubs.push(snap(F.query(scol('knocks'), F.where('ownerId', '==', k), F.where('status', 'in', ['waiting', 'message'])), s => {
    S_knocksIn = list(s);
    const w = S_knocksIn.filter(x => x.status === 'waiting').map(x => x.id).sort().join('|');
    if (w && w !== lastKnockSeen) { chime(); const x = S_knocksIn.find(y => y.status === 'waiting'); try { if (window.Notification && Notification.permission === 'granted') new Notification('✊ ' + (x.fromName || ''), { body: L('is knocking at your office', 'يطرق باب مكتبك', 'frappe à votre bureau'), tag: 'knock' }); } catch (e) {} }
    lastKnockSeen = w; softRender();
  }, onErr));
}
function chime() { try { const a = new (window.AudioContext || window.webkitAudioContext)(); [660, 880].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = f; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.0001, a.currentTime + i * .25); g.gain.exponentialRampToValueAtTime(0.25, a.currentTime + i * .25 + .02); g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + i * .25 + .22); o.start(a.currentTime + i * .25); o.stop(a.currentTime + i * .25 + .25); }); } catch (e) {} }
function knockBar() {
  const w = (S_knocksIn || []).filter(x => x.status === 'waiting');
  const mine = myKnock && myKnock.status;
  let html = w.map(x => `<div class="knockbar"><div><b>✊ ${esc(x.fromName || '')} ${L('is knocking at', 'يطرق باب', 'frappe à')} ${esc(x.roomName || '')}</b>${x.msg ? `<div>“${esc(x.msg)}”</div>` : ''}</div><div class="row"><button onclick="answerKnock('${esc(x.id)}','accepted')">✓ ${L('Let in and talk', 'اسمحي بالدخول وتحدّثي', 'Faire entrer')}</button><button class="secondary" onclick="answerKnock('${esc(x.id)}','declined')">${L('Not now', 'ليس الآن', 'Pas maintenant')}</button></div></div>`).join('');
  if (mine === 'waiting') html += `<div class="knockbar wait"><div><b>⏳ ${L('Waiting for', 'بانتظار', 'En attente de')} ${esc(myKnock.ownerName || '')}</b><div class="hint">${L('You’ll hear a sound and see a Join button as soon as they let you in.', 'ستسمع صوتاً ويظهر زر الدخول فور السماح لك.', 'Un son et un bouton apparaîtront dès qu’on vous fait entrer.')}</div></div><div class="row"><button class="secondary" onclick="leaveNote()">✉ ${L('Leave a message instead', 'اترك رسالة بدلاً من ذلك', 'Laisser un message')}</button><button class="secondary" onclick="cancelKnock()">${L('Cancel', 'إلغاء', 'Annuler')}</button></div></div>`;
  if (mine === 'accepted') html += `<div class="knockbar go"><div><b>✅ ${esc(myKnock.ownerName || '')} ${L('let you in', 'سمح لك بالدخول', 'vous fait entrer')}</b><div class="hint">${L('Tap Join now: the call opens with your microphone on.', 'اضغط ادخل الآن: تفتح المكالمة والميكروفون يعمل.', 'Touchez Entrer : l’appel s’ouvre micro activé.')}</div></div><button class="joinbtn" onclick="joinAccepted()">▶ ${L('Join now', 'ادخل الآن', 'Entrer')}</button></div>`;
  if (mine === 'declined') html += `<div class="knockbar"><div><b>${esc(myKnock.ownerName || '')} ${L('can’t talk right now', 'غير متاح الآن', 'n’est pas disponible')}</b></div><div class="row"><button class="secondary" onclick="leaveNote()">✉ ${L('Leave a message', 'اترك رسالة', 'Laisser un message')}</button><button class="secondary" onclick="cancelKnock()">OK</button></div></div>`;
  return html;
}
function knock(id) {
  const r = S_rooms.find(x => x.id === id); if (!r) return;
  modal(`<h2>✊ ${L('Knock on', 'اطرق باب', 'Frapper à')} ${esc(r.name)}</h2><p class="hint">${L('The owner hears a knock wherever they are in Pathways LMS. When they let you in, you both join the call straight away.', 'يسمع صاحب المكتب الطرق أينما كان في Pathways LMS، وعندما يسمح لك تدخلان المكالمة فوراً.', 'Le propriétaire entend le coup ; s’il accepte, vous rejoignez l’appel aussitôt.')}</p>
  ${formInput(L('What is it about? (optional)', 'ما الموضوع؟ (اختياري)', 'Pour quoi ? (facultatif)'), 'kMsg', '', 'text', 'maxlength="200"')}
  <div class="row"><button onclick="sendKnock('${esc(id)}','waiting')">✊ ${L('Knock', 'اطرق', 'Frapper')}</button><button class="secondary" onclick="sendKnock('${esc(id)}','message')">✉ ${L('Just leave a message', 'اترك رسالة فقط', 'Laisser un message')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
let myKnockUnsub = null;
async function sendKnock(id, status) {
  const r = S_rooms.find(x => x.id === id); if (!r) return;
  const msg = (val('kMsg') || '').trim().slice(0, 200);
  if (status === 'message' && !msg) return notify(L('Write your message first.', 'اكتب رسالتك أولاً.', 'Écrivez d’abord votre message.'));
  closeModal();
  const kid = `${id}_${uid()}`;
  let ok;
  const old = await F.getDoc(sdoc('knocks', kid)).catch(() => null);
  if (old && old.exists()) ok = await guard(() => F.updateDoc(sdoc('knocks', kid), { msg, status, at: F.serverTimestamp() }));
  else ok = await guard(() => F.setDoc(sdoc('knocks', kid), { roomId: id, roomName: r.name, ownerId: r.ownerId, ownerName: r.ownerName || '', fromId: uid(), fromName: me.name || '', fromRole: me.role, msg, status, at: F.serverTimestamp() }));
  if (!ok) return;
  if (status === 'message') return notify(L('Message left at the door.', 'تُركت الرسالة على الباب.', 'Message laissé.'));
  if (myKnockUnsub) try { myKnockUnsub(); } catch (e) {}
  myKnockUnsub = snap(sdoc('knocks', kid), d => { const prev = myKnock && myKnock.status; myKnock = d.exists() ? { id: d.id, ...d.data() } : null; if (myKnock && myKnock.status === 'accepted' && prev !== 'accepted') chime(); softRender(); }, onErr);
}
async function answerKnock(kid, status) {
  const x = S_knocksIn.find(y => y.id === kid); if (!x) return;
  await guard(() => F.updateDoc(sdoc('knocks', kid), { status, answeredAt: F.serverTimestamp() }));
  if (status === 'accepted') enterRoom(x.roomId);
}
async function joinAccepted() {
  if (!myKnock) return; const kid = myKnock.id, rid = myKnock.roomId;
  try { await F.updateDoc(sdoc('knocks', kid), { status: 'done' }); } catch (e) {}
  if (myKnockUnsub) try { myKnockUnsub(); } catch (e) {} myKnockUnsub = null; myKnock = null;
  enterRoom(rid);
}
function leaveNote() { const rid = myKnock && myKnock.roomId; cancelKnock(true); if (rid) { knock(rid); setTimeout(() => { const el = document.getElementById('kMsg'); if (el) el.focus(); }, 50); } }
async function cancelKnock(quiet) {
  const kid = myKnock && myKnock.id; if (myKnockUnsub) try { myKnockUnsub(); } catch (e) {} myKnockUnsub = null; myKnock = null;
  if (kid) try { await F.deleteDoc(sdoc('knocks', kid)); } catch (e) {}
  if (!quiet) render();
}
function doorNotes() {
  const ms = (S_knocksIn || []).filter(x => x.status === 'message');
  modal(`<h2>✉ ${L('Messages at your door', 'رسائل على بابك', 'Messages à votre porte')}</h2>${ms.map(x => `<div class="item"><b>${esc(x.fromName || '')}</b> <span class="hint">· ${esc(roleLabel(x.fromRole))} · ${esc(x.roomName || '')}</span><div>${esc(x.msg || '')}</div><div class="row"><button class="tablebtn secondary" onclick="closeModal();openChatWith('${esc(x.fromId)}');go('inbox')">✉ ${L('Reply', 'رد', 'Répondre')}</button><button class="tablebtn secondary" onclick="answerKnock('${esc(x.id)}','done');closeModal()">✓ ${L('Done', 'تم', 'Fait')}</button></div></div>`).join('') || '<p class="hint">—</p>'}<div class="row"><button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
async function openShelf(id) {
  const r = S_rooms.find(x => x.id === id); if (!r) return;
  let course = '';
  if (r.courseId) {
    try {
      const q = canTeach() ? F.query(scol('lessons'), F.where('courseId', '==', r.courseId), F.where('kind', '==', 'material'))
        : F.query(scol('lessons'), F.where('courseId', '==', r.courseId), F.where('kind', '==', 'material'), F.where('published', '==', true));
      const ms = list(await F.getDocs(q)).filter(m => m.published !== false || canTeach());
      course = ms.length ? ms.map(m => `<div class="shelfitem"><h3>📎 ${esc(m.title)}${m.unit ? ` <span class="hint">· ${esc(m.unit)}</span>` : ''}</h3>${m.body ? `<p>${esc(m.body).replace(/\n/g, '<br>')}</p>` : ''}${appsBlock(m.links)}</div>`).join('') : `<p class="hint">${L('This course has no materials yet. Teachers add them in the course: Classwork › + Material.', 'لا توجد مواد لهذا المقرر بعد. يضيفها المعلم من المقرر: أعمال الفصل › + مادة.', 'Pas encore de supports : Travaux › + Support.')}</p>`;
    } catch (e) { console.warn(e); course = `<p class="hint">${L('This course’s materials are for its own class.', 'مواد هذا المقرر لطلاب فصله.', 'Réservé à la classe du cours.')}</p>`; }
  }
  modal(`<h2>📚 ${esc(r.name)} · ${L('Shelf', 'الرف', 'Étagère')}</h2>${r.shelf ? appsBlock(r.shelf) : ''}${r.courseId ? `<h3>${esc(r.courseTitle || '')}</h3>${course}` : ''}<div class="row"><button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
async function enterRoom(id) {
  const r = S_rooms.find(x => x.id === id); if (!r) return;
  myRoom = id;
  await guard(() => F.setDoc(sdoc('presence', uid()), { room: id, name: me.name || '', role: me.role, at: F.serverTimestamp() }));
  if (r.link && /^https:\/\//.test(r.link)) window.open(r.link, '_blank', 'noopener');
  if (!presTimer) presTimer = setInterval(() => { if (myRoom) F.setDoc(sdoc('presence', uid()), { room: myRoom, name: me.name || '', role: me.role, at: F.serverTimestamp() }).catch(() => {}); }, 5 * 6e4);
  render();
}
async function leaveRoom() { myRoom = null; if (presTimer) { clearInterval(presTimer); presTimer = null; } try { await F.deleteDoc(sdoc('presence', uid())); } catch (e) {} render(); }
function editRoom(id, kind) {
  const r = id ? S_rooms.find(x => x.id === id) : null; editingRoom = id || null; roomColourPicked = false;
  const k = r ? r.kind : kind || 'staff', mineOffice = !r && kind === 'office';
  modal(`<h2>${r ? L('Edit room', 'تعديل الغرفة', 'Modifier la salle') : mineOffice ? L('Open my office', 'افتح مكتبي', 'Ouvrir mon bureau') : L('Add a room', 'إضافة غرفة', 'Ajouter une salle')}</h2>
  ${formInput(L('Room name', 'اسم الغرفة', 'Nom'), 'rmName', r ? r.name : mineOffice ? `${me.name || ''} · ${L('Office', 'المكتب', 'Bureau')}` : '', 'text', 'maxlength="60"')}
  <div class="formgrid">${formSelect(L('Kind', 'النوع', 'Type'), 'rmKind', Object.keys(ROOM_KINDS), k, v => ROOM_KINDS[v] + ' ' + KIND_NAME(v), 'onchange="kindColour(this.value)"')}
  ${formSelect(L('Who can walk in', 'من يمكنه الدخول', 'Qui peut entrer'), 'rmAud', ['all', 'students', 'staff'], r ? r.audience : mineOffice ? 'all' : 'staff', v => v === 'all' ? L('Everyone: staff, students and parents', 'الجميع: المعلمون والطلاب والأهل', 'Tous') : v === 'students' ? L('Students only (teachers can still look in)', 'الطلاب فقط (يمكن للمعلمين الاطلاع)', 'Élèves seulement') : L('Teachers and staff only', 'المعلمون والإدارة فقط', 'Enseignants et personnel'))}</div>
  ${formSelect(L('Coming in', 'الدخول', 'Entrée'), 'rmKnock', ['yes', 'no'], r ? (r.knock === false ? 'no' : 'yes') : 'yes', v => v === 'yes' ? L('Visitors knock and wait for my yes (offices)', 'الزوار يطرقون وينتظرون موافقتي (المكاتب)', 'Les visiteurs frappent et attendent') : L('Anyone allowed can walk straight in', 'يمكن لمن يُسمح له الدخول مباشرة', 'Entrée libre'))}
  ${formSelect(L('Door', 'الباب', 'Porte'), 'rmStatus', ['open', 'busy', 'away'], r ? r.status || 'open' : 'open', v => ({ open: L('Open: walk in', 'مفتوح: ادخل', 'Ouvert'), busy: L('Busy: knock first', 'مشغول: اطرق أولاً', 'Occupé'), away: L('Away', 'غير موجود', 'Absent') }[v]))}
  <div class="field"><label for="rmLink">${L('Google Meet link for this room', 'رابط Google Meet لهذه الغرفة', 'Lien Meet de la salle')}</label><div class="row"><input id="rmLink" value="${esc(r ? r.link || '' : '')}" placeholder="https://meet.google.com/…" style="flex:1;min-width:0"><a class="dlbtn" href="https://meet.google.com/new" target="_blank" rel="noopener">＋ ${L('New Google Meet link', 'رابط Google Meet جديد', 'Nouveau lien Meet')}</a></div></div>
  <div class="field"><label for="rmShelf">📚 ${L('Shelf: materials kept in this room, one link per line', 'الرف: المواد المحفوظة في هذه الغرفة، رابط في كل سطر', 'Étagère : supports de la salle, un lien par ligne')}</label><span class="hint">${L('Drive files, videos, worksheets, slides. To name one: Name | https://link', 'ملفات Drive وفيديوهات وأوراق عمل وشرائح. للتسمية: الاسم | https://الرابط', 'Fichiers Drive, vidéos, fiches. Nom | https://lien')}</span><textarea id="rmShelf" style="min-height:90px">${esc(r ? r.shelf || '' : '')}</textarea>${upBtn('rmShelf')}</div>
  ${formSelect(L('Also show this course’s materials on the shelf', 'اعرضي أيضاً مواد هذا المقرر على الرف', 'Afficher aussi les supports de ce cours'), 'rmCourse', ['', ...myCourses().map(c => c.id)], r ? r.courseId || '' : '', v => { if (!v) return '—'; const c = myCourses().find(x => x.id === v); return c ? `${c.title} — ${c.grade} ${c.class}` : v; })}
  <div class="field"><span class="flabel" id="rmColorLbl">${L('Colour', 'اللون', 'Couleur')}</span><div class="swatches" role="radiogroup" aria-labelledby="rmColorLbl">${ROOM_COLORS.map((c, i) => `<label title="${esc(colourName(c))}"><input type="radio" name="rmColor" value="${c}" onchange="colourPicked()" aria-label="${esc(colourName(c))}" ${(r ? roomColor(r) : KIND_COLOR[k] || ROOM_COLORS[0]) === c ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</div></div>
  <div class="row"><button onclick="saveRoom()">${t('save')}</button>${r ? `<button class="warn" onclick="deleteRoom('${esc(r.id)}')">${L('Delete', 'حذف', 'Supprimer')}</button>` : ''}<button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
let editingRoom = null, roomColourPicked = false;
// A new room takes its kind's colour until the person picks one themselves.
function colourPicked() { roomColourPicked = true; }
function kindColour(k) { if (roomColourPicked || editingRoom) return; const el = document.querySelector(`input[name=rmColor][value="${KIND_COLOR[k] || ROOM_COLORS[0]}"]`); if (el) el.checked = true; }
async function saveRoom() {
  const name = val('rmName').trim(); if (!name) return notify(t('titleReq'));
  const link = val('rmLink').trim(); if (link && !/^https:\/\/[^\s]+$/.test(link)) return notify(L('The video link must start with https://', 'يجب أن يبدأ رابط الفيديو بـ https://', 'Le lien doit commencer par https://'));
  const c = (document.querySelector('input[name=rmColor]:checked') || {}).value || KIND_COLOR[val('rmKind')] || ROOM_COLORS[0];
  const shelfLines = val('rmShelf').split('\n').map(x => x.trim()).filter(Boolean), badShelf = shelfLines.findIndex(x => !appFor(x));
  if (badShelf >= 0) return notify(L(`Shelf line ${badShelf + 1} needs a link that starts with https://`, `سطر الرف ${badShelf + 1} يحتاج رابطاً يبدأ بـ https://`, `La ligne ${badShelf + 1} de l’étagère doit contenir un lien https://`));
  const course = myCourses().find(x => x.id === val('rmCourse'));
  const d = { knock: val('rmKnock') !== 'no', shelf: shelfLines.join('\n').slice(0, 4000), courseId: course ? course.id : '', courseTitle: course ? `${course.title} · ${course.grade} ${course.class}`.slice(0, 120) : '', name: name.slice(0, 60), kind: val('rmKind') || 'staff', audience: ['all', 'students'].includes(val('rmAud')) ? val('rmAud') : 'staff', status: val('rmStatus') || 'open', link: link.slice(0, 500), color: ROOM_COLORS.includes(c) ? c : ROOM_COLORS[0], colorSet: true, updatedAt: F.serverTimestamp() };
  closeModal();
  if (editingRoom) await guard(() => F.updateDoc(sdoc('rooms', editingRoom), d));
  else await guard(() => F.addDoc(scol('rooms'), { ...d, ownerId: uid(), ownerName: me.name || '', order: S_rooms.length }));
}
function deleteRoom(id) { closeModal(); ask(L('Delete this room?', 'حذف هذه الغرفة؟', 'Supprimer cette salle ?'), () => guard(() => F.deleteDoc(sdoc('rooms', id)))); }

/* ---------- apps inside lessons (free embeds, no keys) ---------- */
/* Files kept in the school's own database, in small pieces (free plan: no paid file storage). */
const DBFILE_MAX = 5 * 1024 * 1024, DBFILE_PART = 700 * 1024;
const fileIcon = (t, n) => /^image\//.test(t) ? '🖼' : /pdf/.test(t) || /\.pdf$/i.test(n) ? '📕' : /audio/.test(t) ? '🎧' : /video/.test(t) ? '🎬' : /sheet|excel|csv/.test(t) || /\.(xlsx?|csv)$/i.test(n) ? '▦' : /presentation|powerpoint/.test(t) || /\.pptx?$/i.test(n) ? '🖼' : '📄';
async function uploadDbFile(f, scope) {
  if (!f) return null;
  if (f.size > DBFILE_MAX) { notify(L(`“${f.name}” is larger than 5 MB. For big files like videos, put them in Google Drive and paste the link.`, `الملف «${f.name}» أكبر من ٥ ميجابايت. للملفات الكبيرة كالفيديو، ضعيها في جوجل درايف والصقي الرابط.`, `« ${f.name} » dépasse 5 Mo. Utilisez un lien Drive.`)); return null; }
  const buf = new Uint8Array(await f.arrayBuffer()), n = Math.max(1, Math.ceil(buf.length / DBFILE_PART));
  const ref = F.doc(scol('files'));
  const meta = { name: f.name.slice(0, 120), type: (f.type || 'application/octet-stream').slice(0, 100), size: f.size, n, scope, ownerId: uid(), ownerName: (me.name || '').slice(0, 100), createdAt: F.serverTimestamp() };
  const ok = await guard(async () => {
    await F.setDoc(ref, meta);
    for (let i = 0; i < n; i++) {
      const part = buf.subarray(i * DBFILE_PART, (i + 1) * DBFILE_PART); let bin = '';
      for (let j = 0; j < part.length; j += 0x8000) bin += String.fromCharCode.apply(null, part.subarray(j, j + 0x8000));
      await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'files', ref.id, 'parts', String(i)), { d: btoa(bin) });
    }
  });
  return ok === false ? null : { id: ref.id, name: meta.name, size: f.size };
}
async function openDbFile(id) {
  try {
    const m = await F.getDoc(sdoc('files', id)); if (!m.exists()) return notify(L('This file was removed.', 'تم حذف هذا الملف.', 'Fichier supprimé.'));
    const x = m.data(), parts = [];
    for (let i = 0; i < x.n; i++) { const p = await F.getDoc(F.doc(fb.fs, 'schools', sid(), 'files', id, 'parts', String(i))); const b = atob(p.data().d); const u = new Uint8Array(b.length); for (let j = 0; j < b.length; j++) u[j] = b.charCodeAt(j); parts.push(u); }
    const url = URL.createObjectURL(new Blob(parts, { type: x.type }));
    const viewable = /^(image\/|application\/pdf|audio\/|video\/|text\/plain)/.test(x.type);
    const a = document.createElement('a'); a.href = url; if (viewable) a.target = '_blank'; else a.download = x.name; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch (e) { console.warn(e); notify(L('This file could not be opened.', 'تعذّر فتح الملف.', 'Impossible d’ouvrir ce fichier.')); }
}
function uploadInto(taId) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
  inp.onchange = async () => {
    const ta = document.getElementById(taId), btn = document.getElementById(taId + 'Up'); if (!ta) return;
    for (const f of inp.files) {
      if (btn) btn.textContent = '⏳ ' + L('Uploading', 'جارٍ الرفع', 'Envoi') + ' ' + f.name;
      const r = await uploadDbFile(f, 'school'); if (r) ta.value = (ta.value.trim() ? ta.value.trim() + '\n' : '') + `${r.name.replace(/\|/g, ' ')} | file:${r.id}`;
    }
    if (btn) btn.textContent = '⇪ ' + L('Upload files', 'رفع ملفات', 'Téléverser');
  };
  inp.click();
}
const upBtn = id => `<button type="button" class="secondary tablebtn" id="${id}Up" onclick="uploadInto('${id}')">⇪ ${L('Upload files', 'رفع ملفات', 'Téléverser')}</button> <span class="hint">${L('Up to 5 MB each: PDF, Word, PowerPoint, pictures, audio. Free.', 'حتى ٥ ميجابايت للملف: PDF ووورد وباوربوينت وصور وصوت. مجاناً.', 'Jusqu’à 5 Mo chacun.')}</span>`;
function appFor(raw) {
  { const parts = String(raw || '').split('|'), ref = (parts.length > 1 ? parts[1] : parts[0]).trim(), fm = ref.match(/^file:([A-Za-z0-9]{10,40})$/);
    if (fm) { const name = parts.length > 1 ? parts[0].trim() : L('File', 'ملف', 'Fichier'); return { app: L('File', 'ملف', 'Fichier'), icon: fileIcon('', name), url: '', file: fm[1], name, embed: '' }; } }
  const parts = String(raw || '').split('|'), url = safeUrl((parts.length > 1 ? parts[1] : parts[0]).trim()), name = parts.length > 1 ? parts[0].trim() : '';
  if (!url) return null;
  let u; try { u = new URL(url); } catch (e) { return null; }
  const h = u.hostname.replace(/^www\./, ''), p = u.pathname, m = (re) => (url.match(re) || [])[1];
  const yt = youtubeId(url);
  if (yt) return { app: 'YouTube', icon: '▶', url, name, embed: `https://www.youtube-nocookie.com/embed/${yt}` };
  if (h === 'vimeo.com' && m(/vimeo\.com\/(\d+)/)) return { app: 'Vimeo', icon: '▶', url, name, embed: `https://player.vimeo.com/video/${m(/vimeo\.com\/(\d+)/)}` };
  if (h === 'drive.google.com' && driveId(url)) return { app: 'Google Drive', icon: '📁', url, name, embed: `https://drive.google.com/file/d/${driveId(url)}/preview` };
  const gd = url.match(/docs\.google\.com\/(document|presentation|spreadsheets|forms)\/d\/(e\/)?([\w-]{20,})/);
  if (gd) { const kind = gd[1], id = (gd[2] || '') + gd[3];
    const embed = kind === 'presentation' ? `https://docs.google.com/presentation/d/${id}/embed` : kind === 'forms' ? `https://docs.google.com/forms/d/${id}/viewform?embedded=true` : `https://docs.google.com/${kind}/d/${id}/preview`;
    return { app: { document: 'Google Docs', presentation: 'Google Slides', spreadsheets: 'Google Sheets', forms: 'Google Forms' }[kind], icon: { document: '📄', presentation: '🖼', spreadsheets: '▦', forms: '☑' }[kind], url, name, embed }; }
  if (h === 'canva.com' && /\/design\//.test(p)) return { app: 'Canva', icon: '🎨', url, name, embed: url.split('?')[0].replace(/\/(edit|view)$/, '') + '/view?embed' };
  if (h === 'geogebra.org' && m(/geogebra\.org\/m\/(\w+)/)) return { app: 'GeoGebra', icon: '📐', url, name, embed: `https://www.geogebra.org/material/iframe/id/${m(/geogebra\.org\/m\/(\w+)/)}` };
  if (h === 'desmos.com' && /\/calculator/.test(p)) return { app: 'Desmos', icon: '📈', url, name, embed: url.split('?')[0] + '?embed' };
  const cards = [['wordwall.net', 'Wordwall', '🧩'], ['quizizz.com', 'Quizizz', '❓'], ['wayground.com', 'Quizizz', '❓'], ['kahoot.it', 'Kahoot!', '🎯'], ['kahoot.com', 'Kahoot!', '🎯'], ['create.kahoot.it', 'Kahoot!', '🎯'], ['padlet.com', 'Padlet', '📌'], ['khanacademy.org', 'Khan Academy', '🎓'], ['blooket.com', 'Blooket', '🎲'], ['nearpod.com', 'Nearpod', '🖥'], ['quizlet.com', 'Quizlet', '🃏'], ['liveworksheets.com', 'Liveworksheets', '✏'], ['genial.ly', 'Genially', '✨'], ['flip.com', 'Flip', '🎬'], ['quran.com', 'Quran.com', '📖']];
  const c = cards.find(([d]) => h === d || h.endsWith('.' + d));
  return { app: c ? c[1] : h, icon: c ? c[2] : '🔗', url, name, embed: '' };
}
function appsBlock(text) {
  const apps = String(text || '').split('\n').map(s => s.trim()).filter(Boolean).map(appFor).filter(Boolean);
  if (!apps.length) return '';
  return `<div class="apps">${apps.map(a => a.embed ? `<div class="appembed"><div class="apphead"><span>${a.icon} <b>${esc(a.name || a.app)}</b>${a.name ? ` <span class="hint">· ${esc(a.app)}</span>` : ''}</span><a href="${esc(a.url)}" target="_blank" rel="noopener" class="hint">${L('Open in a new tab', 'افتح في نافذة جديدة', 'Ouvrir dans un onglet')} ↗</a></div><div class="video"><iframe src="${esc(a.embed)}" title="${esc(a.app)}" loading="lazy" allow="autoplay; fullscreen; clipboard-write" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe></div></div>`
    : a.file ? `<button type="button" class="appcard filecard" onclick="openDbFile('${esc(a.file)}')"><span class="appicon">${a.icon}</span><span><b>${esc(a.name)}</b><span class="hint">${L('Open or download', 'افتح أو حمّل', 'Ouvrir ou télécharger')}</span></span></button>`
    : `<a class="appcard" href="${esc(a.url)}" target="_blank" rel="noopener"><span class="appicon">${a.icon}</span><span><b>${esc(a.name || a.app)}</b><span class="hint">${esc(a.app)} · ${L('opens in a new tab', 'يفتح في نافذة جديدة', 'nouvel onglet')}</span></span><span class="go">↗</span></a>`).join('')}</div>`;
}
const urlsIn = text => (String(text || '').match(/https?:\/\/[^\s<>"')]+/g) || []).join('\n');

/* ---------- import: Canvas course export (.imscc) and quiz questions from a sheet ---------- */
async function unzipFiles(buf) {
  const dv = new DataView(buf), u8 = new Uint8Array(buf), out = {};
  let e = buf.byteLength - 22; while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('not a zip');
  let n = dv.getUint16(e + 10, true), off = dv.getUint32(e + 16, true);
  const td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (dv.getUint32(off, true) !== 0x02014b50) break;
    const method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true), nlen = dv.getUint16(off + 28, true), xlen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true), loff = dv.getUint32(off + 42, true);
    const name = td.decode(u8.subarray(off + 46, off + 46 + nlen));
    off += 46 + nlen + xlen + clen;
    if (name.endsWith('/') || !/\.(xml|html?|qti)$/i.test(name)) continue;
    const ds = loff + 30 + dv.getUint16(loff + 26, true) + dv.getUint16(loff + 28, true), data = u8.subarray(ds, ds + csize);
    if (method === 0) out[name] = td.decode(data);
    else if (method === 8) out[name] = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
  }
  return out;
}
const xmlDoc = s => new DOMParser().parseFromString(s, 'text/xml');
const kids = (el, tag) => [...(el ? el.children : [])].filter(c => c.localName === tag);
const first = (el, tag) => el ? [...el.getElementsByTagName('*')].find(c => c.localName === tag) : null;
const allTags = (el, tag) => el ? [...el.getElementsByTagName('*')].filter(c => c.localName === tag) : [];
function htmlToText(html) {
  const d = new DOMParser().parseFromString(String(html || ''), 'text/html');
  d.querySelectorAll('script,style').forEach(x => x.remove());
  d.querySelectorAll('br').forEach(x => x.replaceWith('\n'));
  d.querySelectorAll('p,div,li,h1,h2,h3,h4,tr').forEach(x => x.append('\n'));
  d.querySelectorAll('li').forEach(x => x.prepend('• '));
  const links = [...d.querySelectorAll('a[href],iframe[src]')].map(a => { const u = a.getAttribute('href') || a.getAttribute('src'); return /^https?:\/\//.test(u) ? ((a.textContent || '').trim() && a.tagName === 'A' ? `${a.textContent.trim().slice(0, 60)} | ${u}` : u) : ''; }).filter(Boolean);
  return { text: (d.body ? d.body.textContent : '').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), links: [...new Set(links)] };
}
function parseQti(xml) {
  const d = xmlDoc(xml), qs = [], key = [];
  allTags(d, 'item').forEach(it => {
    const qt = htmlToText((first(first(it, 'presentation'), 'mattext') || {}).textContent || '').text;
    if (!qt) return;
    const lid = first(it, 'response_lid');
    if (lid) {
      const labels = allTags(lid, 'response_label');
      const opts = labels.map(l => htmlToText((first(l, 'mattext') || {}).textContent || '').text.slice(0, 200));
      const right = allTags(it, 'respcondition').find(rc => /^(100|[1-9]\d*(\.\d+)?)$/.test(((first(rc, 'setvar') || {}).textContent || '').trim()));
      const rid = right ? ((first(right, 'varequal') || {}).textContent || '').trim() : '';
      const k = labels.findIndex(l => l.getAttribute('ident') === rid);
      if (opts.length >= 2 && k >= 0) { qs.push({ q: qt.slice(0, 500), options: opts.slice(0, 8) }); key.push(k); }
      return;
    }
    const ans = allTags(it, 'varequal').map(v => v.textContent.trim()).filter(Boolean)[0];
    if (ans) { qs.push({ q: qt.slice(0, 500), options: [] }); key.push(ans.slice(0, 200)); }
  });
  return { questions: qs.slice(0, 100), key: key.slice(0, 100) };
}
async function readCanvasExport(file) {
  const files = await unzipFiles(await file.arrayBuffer());
  const man = files['imsmanifest.xml']; if (!man) throw new Error('no manifest');
  const md = xmlDoc(man), res = {};
  allTags(md, 'resource').forEach(r => { res[r.getAttribute('identifier')] = { type: r.getAttribute('type') || '', href: r.getAttribute('href') || '', files: allTags(r, 'file').map(f => f.getAttribute('href')) }; });
  const unitOf = {};
  const org = first(md, 'organization');
  (org ? allTags(org, 'item') : []).forEach(it => { const ref = it.getAttribute('identifierref'); if (ref) { const mod = it.parentElement && it.parentElement.localName === 'item' ? it.parentElement : null; unitOf[ref] = { unit: mod ? ((kids(mod, 'title')[0] || {}).textContent || '').trim() : '', title: ((kids(it, 'title')[0] || {}).textContent || '').trim() }; } });
  const items = [];
  for (const [id, r] of Object.entries(res)) {
    const u = unitOf[id] || {}, path = r.href || r.files[0] || '';
    if (r.files.some(f => /assessment_meta\.xml$/.test(f)) && !/assessment/.test(r.type)) continue; // quiz settings file; the quiz itself is its own resource
    if (/assessment/.test(r.type) || r.files.some(f => /\.xml\.qti$|assessment_qti\.xml$/.test(f))) {
      const qf = r.files.find(f => /non_cc_assessments\/.*\.qti$/.test(f)) || Object.keys(files).find(f => f.startsWith('non_cc_assessments/' + id)) || r.files.find(f => /assessment_qti\.xml$/.test(f)) || path;
      if (!files[qf]) continue;
      const qz = parseQti(files[qf]), title = u.title || ((first(xmlDoc(files[qf]), 'assessment') || { getAttribute: () => '' }).getAttribute('title')) || 'Quiz';
      if (qz.questions.length) items.push({ kind: 'quiz', title, unit: u.unit, ...qz });
      continue;
    }
    if (/learning-application-resource/.test(r.type) && files[id + '/assignment_settings.xml']) {
      const ad = xmlDoc(files[id + '/assignment_settings.xml']), html = r.files.find(f => /\.html?$/.test(f));
      const body = htmlToText(files[html] || '');
      items.push({ kind: 'task', title: ((first(ad, 'title') || {}).textContent || u.title || 'Assignment').trim(), unit: u.unit, points: Number((first(ad, 'points_possible') || {}).textContent) || 10, due: ((first(ad, 'due_at') || {}).textContent || '').slice(0, 10), text: body.text, links: body.links });
      continue;
    }
    if (/webcontent/.test(r.type) && /^wiki_content\/.*\.html?$/.test(path) && files[path]) {
      const t = (files[path].match(/<title>([\s\S]*?)<\/title>/i) || [])[1];
      const body = htmlToText(files[path]);
      items.push({ kind: 'lesson', title: (u.title || htmlToText(t || '').text || 'Page').trim(), unit: u.unit, text: body.text, links: body.links });
    }
  }
  const seen = new Set();
  return items.filter(x => { const k = x.kind + '|' + x.title; if (seen.has(k)) return false; seen.add(k); return true; });
}
let importItems = [];
function openImport() {
  importItems = [];
  modal(`<h2>⇪ ${L('Import into this course', 'استيراد إلى هذا المقرر', 'Importer dans ce cours')}</h2>
  <div class="panel"><h3>${L('A course from Canvas', 'مقرر من Canvas', 'Un cours Canvas')}</h3><p class="hint">${L('In Canvas: Settings › Export Course Content › Course › Create Export, then download the .imscc file and choose it here. Pages become lessons, assignments become homework and quizzes come with their questions and answers. Everything comes in hidden from students so you can check it first.', 'في Canvas: الإعدادات › تصدير محتوى المقرر › المقرر › إنشاء التصدير، ثم نزّلي ملف ‎.imscc واختاريه هنا. تصبح الصفحات دروساً والتكليفات واجبات، وتأتي الاختبارات بأسئلتها وإجاباتها. كل شيء يأتي مخفياً عن الطلاب حتى تراجعيه.', 'Dans Canvas : Paramètres › Exporter › Cours, puis choisissez le fichier .imscc. Tout arrive masqué pour vérification.')}</p>
  <input type="file" id="impFile" accept=".imscc,.zip" onchange="readImport(this)"><div id="impList"></div></div>
  <div class="panel"><h3>${L('Quiz questions from a sheet', 'أسئلة اختبار من جدول', 'Questions depuis un tableur')}</h3><p class="hint">${L('Copy rows from Excel or Google Sheets: question, then the options, with * before the right one. A question with one answer and no * becomes a short-answer question.', 'انسخي صفوفاً من Excel أو Google Sheets: السؤال ثم الخيارات، وضعي * قبل الصحيح. السؤال بإجابة واحدة بلا * يصبح سؤال إجابة قصيرة.', 'Copiez des lignes : question puis options, * devant la bonne réponse.')}</p>
  <textarea id="impSheet" placeholder="${esc('What is 2 + 2?\t3\t*4\t5')}"></textarea>
  ${formInput(L('Quiz title', 'عنوان الاختبار', 'Titre du quiz'), 'impQuizTitle', '', 'text', 'maxlength="160"')}
  <button class="secondary" onclick="importSheetQuiz()">${L('Make the quiz', 'أنشئي الاختبار', 'Créer le quiz')}</button></div>
  <div class="row"><button class="secondary" onclick="closeModal()">${L('Close', 'إغلاق', 'Fermer')}</button></div>`);
}
async function readImport(inp) {
  const box = document.getElementById('impList'), f = inp.files && inp.files[0]; if (!f || !box) return;
  if (f.size > 60 * 1024 * 1024) { box.innerHTML = `<div class="notice">${L('This file is over 60 MB. Export the course without its files and try again.', 'الملف أكبر من ٦٠ ميجابايت. صدّري المقرر بلا الملفات وحاولي مجدداً.', 'Fichier trop volumineux.')}</div>`; return; }
  box.innerHTML = `<p class="hint">${t('loading')}</p>`;
  try { importItems = await readCanvasExport(f); } catch (e) { console.warn(e); importItems = []; box.innerHTML = `<div class="notice">${L('This doesn’t look like a Canvas course export (.imscc). Check the file and try again.', 'لا يبدو هذا ملف تصدير مقرر من Canvas (‎.imscc). راجعي الملف وحاولي مجدداً.', 'Ce fichier n’est pas un export Canvas (.imscc).')}</div>`; return; }
  if (!importItems.length) { box.innerHTML = `<div class="notice">${L('No pages, assignments or quizzes were found in this file.', 'لم يُعثر على صفحات أو تكليفات أو اختبارات في هذا الملف.', 'Rien à importer dans ce fichier.')}</div>`; return; }
  const cnt = k => importItems.filter(x => x.kind === k).length;
  box.innerHTML = `<p><b>${L('Found', 'وُجد', 'Trouvé')}:</b> ${cnt('lesson')} ${L('lessons', 'دروس', 'leçons')} · ${cnt('task')} ${L('assignments', 'تكليفات', 'devoirs')} · ${cnt('quiz')} ${L('quizzes', 'اختبارات', 'quiz')}</p>
  <div class="scroll" style="max-height:220px">${importItems.map((x, i) => `<label class="checkline"><input type="checkbox" class="impPick" data-i="${i}" checked> ${x.kind === 'quiz' ? '📝' : x.kind === 'task' ? '📄' : '▶'} ${esc(x.title)}${x.unit ? ` <span class="hint">· ${esc(x.unit)}</span>` : ''}${x.kind === 'quiz' ? ` <span class="hint">· ${x.questions.length} ${L('questions', 'أسئلة', 'questions')}</span>` : ''}</label>`).join('')}</div>
  <button onclick="runImport()">⇪ ${L('Import the ticked items', 'استيراد المحدد', 'Importer la sélection')}</button>`;
}
async function runImport() {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const pick = [...document.querySelectorAll('.impPick')].filter(x => x.checked).map(x => importItems[Number(x.dataset.i)]).filter(Boolean);
  if (!pick.length) return;
  closeModal(); notify(L(`Importing ${pick.length} items…`, `جارٍ استيراد ${pick.length} عنصراً…`, `Import de ${pick.length} éléments…`));
  let ok = 0, bad = 0, order = (S_lessons || []).length;
  for (const x of pick) {
    try {
      const base = { courseId: c.id, grade: c.grade, class: c.class, title: String(x.title).slice(0, 160), unit: String(x.unit || '').slice(0, 80), published: false, updatedBy: uid(), updatedAt: F.serverTimestamp() };
      if (x.kind === 'lesson') await F.addDoc(scol('lessons'), { ...base, objective: '', e2: {}, criteria: [], diff: { support: '', extension: '' }, levers: [], video: '', body: String(x.text || '').slice(0, 20000), links: (x.links || []).join('\n').slice(0, 4000), order: ++order, createdBy: uid(), createdAt: F.serverTimestamp() });
      else {
        const due = /^\d{4}-\d{2}-\d{2}$/.test(x.due || '') ? x.due : '';
        const ref = await F.addDoc(scol('assignments'), { ...base, type: x.kind, instructions: [String(x.text || ''), ...(x.links || [])].join('\n').slice(0, 8000), due, dueKey: dueKeyOf(due), points: x.kind === 'quiz' ? x.questions.length : Math.max(0, Math.min(1000, Number(x.points) || 10)), skill: '', rubric: [], versions: { support: '', extension: '' }, questions: x.kind === 'quiz' ? x.questions : [], createdBy: uid(), createdAt: F.serverTimestamp() });
        if (x.kind === 'quiz') await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', ref.id), { courseId: c.id, answers: x.key, updatedBy: uid(), updatedAt: F.serverTimestamp() });
      }
      ok++;
    } catch (e) { console.warn(e); bad++; }
  }
  notify(L(`Imported ${ok}. They are hidden from students until you open each one and set it to Published.`, `تم استيراد ${ok}. كلها مخفية عن الطلاب حتى تفتحي كل عنصر وتجعليه «منشوراً».`, `${ok} importés, masqués jusqu’à publication.`) + (bad ? ' ' + L(`${bad} could not be imported.`, `تعذّر استيراد ${bad}.`, `${bad} non importés.`) : ''));
}
function parseSheetQuiz(text) {
  const qs = [], key = [], bad = [];
  String(text || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean).forEach((line, i) => {
    const f = line.split(/\t|;|,(?=\s*\*?[^,]*$)|,/).map(x => x.trim()).filter(x => x !== '');
    if (i === 0 && /^(question|السؤال)/i.test(f[0] || '')) return;
    const q = f.shift(); if (!q) return;
    if (f.length === 1 && !f[0].startsWith('*')) { qs.push({ q: q.slice(0, 500), options: [] }); key.push(f[0].slice(0, 200)); return; }
    const k = f.findIndex(x => x.startsWith('*'));
    if (f.length < 2 || k < 0) { bad.push(i + 1); return; }
    qs.push({ q: q.slice(0, 500), options: f.map(x => x.replace(/^\*\s*/, '').slice(0, 200)).slice(0, 8) }); key.push(k);
  });
  return { questions: qs.slice(0, 100), key: key.slice(0, 100), bad };
}
async function importSheetQuiz() {
  const c = S.courses.find(x => x.id === openCourse); if (!c) return;
  const p = parseSheetQuiz(val('impSheet')), title = val('impQuizTitle').trim() || L('Imported quiz', 'اختبار مستورد', 'Quiz importé');
  if (p.bad.length) return notify(L(`Check rows ${p.bad.slice(0, 10).join(', ')}: each needs a question, at least two options and * before the right one.`, `راجعي الصفوف ${p.bad.slice(0, 10).join('، ')}: يلزم سؤال وخياران على الأقل و* قبل الصحيح.`, `Vérifiez les lignes ${p.bad.slice(0, 10).join(', ')}.`));
  if (!p.questions.length) return notify(L('Paste at least one question.', 'الصقي سؤالاً واحداً على الأقل.', 'Collez au moins une question.'));
  closeModal();
  await guard(async () => {
    const ref = await F.addDoc(scol('assignments'), { courseId: c.id, grade: c.grade, class: c.class, type: 'quiz', title: title.slice(0, 160), unit: '', instructions: '', due: '', dueKey: dueKeyOf(''), points: p.questions.length, published: false, skill: '', rubric: [], versions: { support: '', extension: '' }, questions: p.questions, createdBy: uid(), createdAt: F.serverTimestamp(), updatedBy: uid(), updatedAt: F.serverTimestamp() });
    await F.setDoc(F.doc(fb.fs, 'schools', sid(), 'answerKeys', ref.id), { courseId: c.id, answers: p.key, updatedBy: uid(), updatedAt: F.serverTimestamp() });
  });
  notify(L(`Quiz made with ${p.questions.length} questions. It’s hidden until you set it to Published.`, `تم إنشاء الاختبار بـ${p.questions.length} أسئلة، وهو مخفي حتى تجعليه «منشوراً».`, `Quiz créé (${p.questions.length} questions), masqué jusqu’à publication.`));
}

/* ---------- AI helper: builds an E² prompt for any AI chat; the answer is pasted back (no keys, no cost) ---------- */
function aiLessonPrompt() {
  const c = S.courses.find(x => x.id === openCourse) || {};
  const title = val('lTitle').trim() || '[topic]', obj = val('lObj').trim();
  return `You are helping a teacher plan one lesson using the E² (Engaging & Effective) Teaching Framework.
Course: ${c.title || ''}, ${c.grade || ''}. Lesson topic: ${title}.${obj ? ` Learning objective: ${obj}.` : ''}
Write the lesson in ${lang === 'ar' ? 'Arabic' : lang === 'fr' ? 'French' : 'English'}, simple enough for this age, and answer ONLY in this exact format, keeping the labels in English:
OBJECTIVE: one sentence
HOOK: 2-3 sentences
TEACH: 3-5 sentences
PRACTICE: 3-5 sentences (guided, then partner, then independent)
CONNECT: 1-2 sentences linking to real life
REFLECT: 1-2 sentences
CRITERIA: 3 "I can..." statements, one per line
SUPPORT: how to help struggling learners
EXTENSION: a challenge for advanced learners`;
}
function aiQuizPrompt() {
  const c = S.courses.find(x => x.id === openCourse) || {};
  const title = val('aTitle').trim() || '[topic]';
  return `Write 8 quiz questions for ${c.grade || 'students'} on "${title}" (course: ${c.title || ''}) in ${lang === 'ar' ? 'Arabic' : lang === 'fr' ? 'French' : 'English'}.
Answer ONLY in this exact format, one block per question:
Q: the question
A) option
*B) the correct option, marked with a star
C) option
D) option`;
}
function openAI(kind) {
  const prompt = kind === 'quiz' ? aiQuizPrompt() : aiLessonPrompt();
  const box = document.getElementById('aiBox' + kind); if (!box) return;
  box.innerHTML = `<div class="aibox"><b>✨ ${L('Draft with AI', 'مسودة بالذكاء الاصطناعي', 'Brouillon avec l’IA')}</b>
  <ol class="hint steps"><li>${L('Copy the prompt.', 'انسخي الطلب.', 'Copiez la demande.')}</li><li>${L('Open an AI chat and paste it.', 'افتحي محادثة ذكاء اصطناعي والصقيه.', 'Collez-la dans une IA.')}</li><li>${L('Copy its whole answer back here and tap Fill in. Check everything before you save.', 'انسخي الرد كاملاً هنا واضغطي «املئي»، وراجعي كل شيء قبل الحفظ.', 'Recollez la réponse ici et touchez Remplir. Vérifiez avant d’enregistrer.')}</li></ol>
  <textarea id="aiPrompt${kind}" readonly style="min-height:90px">${esc(prompt)}</textarea>
  <div class="row wrap"><button type="button" class="secondary" onclick="copyText(document.getElementById('aiPrompt${kind}').value,this)">⧉ ${L('Copy prompt', 'انسخي الطلب', 'Copier')}</button><a class="dlbtn" href="https://chatgpt.com/" target="_blank" rel="noopener">ChatGPT ↗</a><a class="dlbtn" href="https://gemini.google.com/app" target="_blank" rel="noopener">Gemini ↗</a><a class="dlbtn" href="https://claude.ai/new" target="_blank" rel="noopener">Claude ↗</a></div>
  <textarea id="aiAnswer${kind}" placeholder="${esc(L('Paste the AI’s answer here', 'الصقي رد الذكاء الاصطناعي هنا', 'Collez la réponse ici'))}" style="min-height:110px"></textarea>
  <button type="button" onclick="fillFromAI('${kind}')">✓ ${L('Fill in', 'املئي', 'Remplir')}</button><div id="aiMsg${kind}"></div></div>`;
}
function aiMsg(kind, text) { const el = document.getElementById('aiMsg' + kind); if (el) { el.textContent = text; el.className = 'notice'; } }
function fillFromAI(kind) {
  const txt = val('aiAnswer' + kind).replace(/\*\*/g, '').replace(/\r/g, '');
  if (kind === 'quiz') {
    const blocks = txt.split(/\n(?=\s*(?:\d+[.)]\s*)?Q\s*[:：])/i).map(b => b.trim()).filter(b => /^(\d+[.)]\s*)?Q\s*[:：]/i.test(b));
    let n = 0; const qb = document.getElementById('qb');
    blocks.forEach(b => {
      const ls = b.split('\n').map(x => x.trim()).filter(Boolean), q = ls[0].replace(/^(\d+[.)]\s*)?Q\s*[:：]\s*/i, '');
      const opts = ls.slice(1).filter(x => /^\*?\s*[A-Ha-h][).:]\s*/.test(x)).map(x => ({ star: x.startsWith('*') || /\*\s*$/.test(x), o: x.replace(/^\*?\s*[A-Ha-h][).:]\s*/, '').replace(/\s*\*\s*$/, '') }));
      if (!q || opts.length < 2 || !opts.some(o => o.star)) return;
      const k = opts.findIndex(o => o.star);
      if (qb) { const empty = [...qb.querySelectorAll('.qcard')].find(cd => !cd.querySelector('.qq').value.trim()); if (empty) empty.remove(); qb.insertAdjacentHTML('beforeend', qCard({ q, options: opts.map(o => o.o) }, k)); n++; }
    });
    return aiMsg(kind, n ? L(`Added ${n} questions. Check them before you save.`, `أُضيف ${n} سؤالاً، راجعيها قبل الحفظ.`, `${n} questions ajoutées.`) : L('No questions were found. The answer needs lines like “Q:” and “*B)”.', 'لم تُوجد أسئلة. يلزم أن يحتوي الرد على أسطر مثل «Q:» و«*B)».', 'Aucune question trouvée.'));
  }
  const grab = lab => { const m = txt.match(new RegExp('(?:^|\\n)\\s*' + lab + '\\s*[:：]\\s*([\\s\\S]*?)(?=\\n\\s*(?:OBJECTIVE|HOOK|TEACH|PRACTICE|CONNECT|REFLECT|CRITERIA|SUPPORT|EXTENSION)\\s*[:：]|$)', 'i')); return m ? m[1].trim() : ''; };
  const set = (id, v) => { const el = document.getElementById(id); if (el && v) el.value = v; };
  set('lObj', grab('OBJECTIVE').split('\n')[0].slice(0, 300));
  ['hook', 'teach', 'practice', 'connect', 'reflect'].forEach(k => set('e2_' + k, grab(k.toUpperCase())));
  set('lCrit', grab('CRITERIA').split('\n').map(x => x.replace(/^[-•*\d.)\s]+/, '').trim()).filter(Boolean).slice(0, 8).join('\n'));
  set('lSupport', grab('SUPPORT')); set('lExtend', grab('EXTENSION'));
  const got = ['OBJECTIVE', 'HOOK', 'TEACH', 'PRACTICE'].filter(grab).length;
  aiMsg(kind, got ? L('Filled in. Read it through and change anything before you save.', 'تمّ الملء. اقرئي كل شيء وعدّلي قبل الحفظ.', 'Rempli. Relisez avant d’enregistrer.') : L('Nothing was filled in. The answer needs the labels HOOK:, TEACH: and so on.', 'لم يُملأ شيء. يلزم أن يحتوي الرد على العناوين HOOK: و TEACH: وغيرها.', 'Rien rempli : il manque les étiquettes HOOK:, TEACH:…'));
}

/* ---------- report cards (term, all courses, teacher comments, attendance) ---------- */
let rcClass = null, rcTerm = '', rcFrom = '', rcTo = '', rcData = null, rcLoading = false;
const termSlug = s => String(s || 'term').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'term';
function uniTermName(d) { const n = d || new Date(), m = n.getMonth(); return (m >= 7 ? L('Fall', 'الخريف', 'Automne') : m >= 5 ? L('Summer', 'الصيف', 'Été') : L('Spring', 'الربيع', 'Printemps')) + ' ' + n.getFullYear(); }
function defaultTerm() { if (uniMode()) { const n = new Date(), m = n.getMonth(), y = n.getFullYear(); return { from: m >= 7 ? `${y}-09-01` : m >= 5 ? `${y}-06-01` : `${y}-02-01`, to: localToday(), name: uniTermName(n) }; }
  const n = new Date(), y = n.getMonth() >= 7 ? n.getFullYear() : n.getFullYear() - 1; return { from: `${y}-09-01`, to: localToday(), name: L(`Term ${y}-${String(y + 1).slice(2)}`, `فصل ${y}-${String(y + 1).slice(2)}`, `Trimestre ${y}-${String(y + 1).slice(2)}`) }; }
function openReportCards(g, c) { rcClass = { g, c }; const d = defaultTerm(); rcTerm = rcTerm || d.name; rcFrom = rcFrom || d.from; rcTo = rcTo || d.to; rcData = null; page = 'reportcards'; render(); loadReportCards(); window.scrollTo(0, 0); }
async function loadReportCards() {
  if (!rcClass || rcLoading) return; rcLoading = true;
  const cs = S.courses.filter(x => x.grade === rcClass.g && x.class === rcClass.c && (isAdmin() || teachesCourse(x, true))).slice(0, 10);
  const ids = cs.map(x => x.id);
  try {
    const [as, subs, att, cm] = ids.length ? await Promise.all([
      F.getDocs(F.query(scol('assignments'), F.where('courseId', 'in', ids))),
      F.getDocs(F.query(scol('submissions'), F.where('courseId', 'in', ids))),
      F.getDocs(F.query(scol('attendance'), F.where('courseId', 'in', ids), F.where('date', '>=', rcFrom))),
      F.getDocs(F.query(scol('comments'), F.where('term', '==', termSlug(rcTerm)), F.where('courseId', 'in', ids)))
    ]) : [null, null, null, null];
    const part = {};
    if (ids.length && partOn()) await Promise.all(rosterFor(rcClass.g, rcClass.c).map(async s => { try { const r = await F.getAggregateFromServer(F.query(scol('partScores'), F.where('studentId', '==', s.id), F.where('date', '>=', rcFrom), F.where('date', '<=', rcTo)), { n: F.count(), avg: F.average('pct') }); part[s.id] = r.data(); } catch (e) { console.warn(e); } }));
    rcData = { cs, as: as ? list(as) : [], subs: subs ? list(subs) : [], att: att ? list(att).filter(a => a.date <= rcTo) : [], cm: cm ? list(cm) : [], part };
  } catch (e) { console.warn(e); rcData = { error: true }; }
  rcLoading = false; render();
}
function reportCardsPage() {
  if (!rcClass) return `<div class="panel empty">—</div>`;
  const ctl = `<div class="panel no-print"><div class="row space"><button class="secondary" onclick="go('gradebook')">← ${navLabel('gradebook')}</button><button onclick="window.print()">🖨 ${L('Print all or save as PDF', 'طباعة الكل أو حفظ PDF', 'Tout imprimer ou PDF')}</button></div>
    ${rcPeriodChips()}<div class="formgrid">${formInput(L('Term name', 'اسم الفصل الدراسي', 'Nom du trimestre'), 'rcTerm', rcTerm, 'text', 'maxlength="40"')}${formInput(L('From', 'من', 'Du'), 'rcFrom', rcFrom, 'date')}${formInput(L('To', 'إلى', 'Au'), 'rcTo', rcTo, 'date')}</div>
    <button class="secondary" onclick="setRcTerm()">↻ ${L('Update', 'تحديث', 'Actualiser')}</button> <span class="hint">${L('Teachers write one short comment per student for their course. Comments save as you leave each box.', 'يكتب كل معلم تعليقاً قصيراً لكل طالب في مقرره، ويُحفظ عند الخروج من الخانة.', 'Chaque enseignant écrit un court commentaire par élève. Enregistré automatiquement.')}</span></div>`;
  if (!rcData) return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), `${esc(rcClass.g)} · ${esc(rcClass.c)}`) + ctl + `<div class="panel empty">${t('loading')}</div>`;
  if (rcData.error) return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), '') + ctl + `<div class="notice">${t('loadErr')}</div>`;
  const roster = rosterFor(rcClass.g, rcClass.c), inTerm = a => { const k = a.due || ''; return !k || (k >= rcFrom && k <= rcTo); };
  const cards = roster.map(s => {
    let gpaPts = 0, gpaCr = 0;
    const rows = rcData.cs.map(c => { const as = rcData.as.filter(a => a.courseId === c.id && inTerm(a));
      const res = G.courseResult(as, rcData.subs.filter(x => x.studentId === s.id), { asOf: rcTo && rcTo < today() ? rcTo : today(), weights: G.weightsFor(c, school) });
      const cm = rcData.cm.find(x => x.studentId === s.id && x.courseId === c.id), mine = isAdmin() || teachesCourse(c, true);
      const pc = res.pct, lg = pc === null ? null : letterFor(pc);
      if (uniMode() && lg && credits(c)) { gpaPts += lg[2] * credits(c); gpaCr += credits(c); }
      if (uniMode()) return `<tr><td><b>${esc(c.title)}</b><div class="hint">${esc(c.teacherName || '')}${c.semester ? ' · ' + esc(c.semester) : ''}</div></td><td>${credits(c) || '—'}</td><td class="rcmark">${pc === null ? '—' : pc + '%'}${res.extra ? ' ✱' : ''}</td><td class="rcmark">${lg ? lg[1] : '—'}</td><td>${lg ? lg[2].toFixed(1) : '—'}</td><td>${mine ? `<textarea class="rccomment" maxlength="600" onchange="saveRcComment('${esc(s.id)}','${esc(c.id)}',this.value)" placeholder="${esc(L('Comment', 'تعليق', 'Commentaire'))}">${esc(cm ? cm.text : '')}</textarea><div class="print-only">${esc(cm ? cm.text : '')}</div>` : esc(cm ? cm.text : '')}</td></tr>`;
      return `<tr><td><b>${esc(c.title)}</b><div class="hint">${esc(c.teacherName || '')}</div></td><td class="rcmark">${pc === null ? '—' : pc + '%'}${res.extra ? ' ✱' : ''}</td><td>${mine ? `<textarea class="rccomment" maxlength="600" onchange="saveRcComment('${esc(s.id)}','${esc(c.id)}',this.value)" placeholder="${esc(L('Comment', 'تعليق', 'Commentaire'))}">${esc(cm ? cm.text : '')}</textarea><div class="print-only">${esc(cm ? cm.text : '')}</div>` : esc(cm ? cm.text : '')}</td></tr>`; }).join('');
    const at = rcData.att.filter(a => a.studentId === s.id), pres = at.filter(a => a.status === 'present' || a.status === 'late').length;
    return `<div class="reportcard"><div class="reporthead"><img src="icons/roots-sprout.svg" width="40" height="40" alt=""><div><h2>${L('Report card', 'الشهادة', 'Bulletin')} · ${esc(rcTerm)}</h2><div><b>${esc(s.name)}</b> · ${esc(s.grade)} ${esc(s.class)} · ${esc(school ? school.name : '')}</div><div class="hint">${fmtDate(rcFrom)} – ${fmtDate(rcTo)}</div></div></div>
      ${uniMode() ? `<table><thead><tr><th>${L('Course', 'المقرر', 'Cours')}</th><th>${L('Credits', 'الساعات', 'Crédits')}</th><th>${L('Mark', 'الدرجة', 'Note')}</th><th>${L('Grade', 'التقدير', 'Lettre')}</th><th>${L('Points', 'النقاط', 'Points')}</th><th>${L('Lecturer comment', 'تعليق المحاضر', 'Commentaire')}</th></tr></thead><tbody>${rows || '<tr><td colspan="6">—</td></tr>'}</tbody></table><p class="gpa"><b>${L('Term GPA', 'المعدل الفصلي', 'Moyenne (GPA)')}:</b> ${gpaCr ? (Math.round(gpaPts / gpaCr * 100) / 100).toFixed(2) + ' / 4.00' : '—'} · <b>${L('Credits counted', 'الساعات المحتسبة', 'Crédits comptés')}:</b> ${gpaCr}</p>` : `<table><thead><tr><th>${L('Course', 'المقرر', 'Cours')}</th><th>${L('Mark', 'الدرجة', 'Note')}</th><th>${L('Teacher comment', 'تعليق المعلم', 'Commentaire')}</th></tr></thead><tbody>${rows || '<tr><td colspan="3">—</td></tr>'}</tbody></table>`}
      <p><b>${navLabel('attendance')}:</b> ${at.length ? `${pct(pres, at.length)}% (${pres}/${at.length})` : '—'}${(rcData.part || {})[s.id] && rcData.part[s.id].n ? ` · <b>${L('Taking part in live classes', 'المشاركة في الحصص المباشرة', 'Participation en direct')}:</b> ${Math.round(rcData.part[s.id].avg)}% (${rcData.part[s.id].n} ${L('classes', 'حصة', 'cours')})` : ''}</p>
      ${rows.includes(' ✱') ? `<p class="hint">✱ ${L('includes extra marks the school allowed as an exception', 'يشمل درجات إضافية سمحت بها المدرسة استثناءً', 'comprend des points en plus accordés par exception')}</p>` : ''}
      <div class="rcsign"><span>${L('Class teacher', 'معلم الفصل', 'Professeur principal')}: ____________</span><span>${L('Principal', 'مدير المدرسة', 'Direction')}: ____________</span>${uniMode() ? '' : `<span>${L('Parent', 'ولي الأمر', 'Parent')}: ____________</span>`}</div></div>`; }).join('');
  return viewTitle(L('Report cards', 'الشهادات', 'Bulletins'), `${esc(rcClass.g)} · ${esc(rcClass.c)} · ${roster.length} ${L('students', 'طالب', 'élèves')}`) + ctl + (cards || `<div class="panel empty">${L('No approved students in this class yet', 'لا يوجد طلاب معتمدون بعد', 'Aucun élève approuvé')}</div>`);
}
function setRcTerm() { rcTerm = val('rcTerm').trim() || defaultTerm().name; rcFrom = val('rcFrom') || rcFrom; rcTo = val('rcTo') || rcTo; rcData = null; render(); loadReportCards(); }
async function saveRcComment(sidv, cid, text) {
  const term = termSlug(rcTerm);
  const ok = await guard(() => F.setDoc(sdoc('comments', `${term}_${sidv}_${cid}`), { term, termName: rcTerm.slice(0, 40), studentId: sidv, courseId: cid, text: String(text || '').slice(0, 600), by: uid(), updatedAt: F.serverTimestamp() }));
  if (ok && rcData && rcData.cm) { const i = rcData.cm.findIndex(x => x.studentId === sidv && x.courseId === cid), d = { studentId: sidv, courseId: cid, text }; if (i >= 0) rcData.cm[i] = { ...rcData.cm[i], ...d }; else rcData.cm.push(d); }
}

/* ---------- student records (admin: the office file PowerSchool usually keeps) ---------- */
let recCache = {};
async function editRecord(id) {
  const u = S.users.find(x => x.id === id); if (!u) return;
  let r = recCache[id];
  if (!r) { try { const d = await F.getDoc(sdoc('records', id)); r = d.exists() ? d.data() : {}; recCache[id] = r; } catch (e) { r = {}; } }
  modal(`<h2>${L('Student record', 'ملف الطالب', 'Dossier élève')}: ${esc(u.name)}</h2><p class="hint">${esc(shownEmail(u.email))} · ${esc(u.grade)} ${esc(u.class)}</p>
  <div class="formgrid">${formInput(L('Student number', 'رقم الطالب', 'N° élève'), 'rNo', r.studentNo || '', 'text', 'maxlength="30"')}${formInput(L('Enrolled on', 'تاريخ الالتحاق', 'Inscrit le'), 'rJoined', r.enrolled || '', 'date')}</div>
  ${formSelect(t('status'), 'rStatus', ['active', 'left', 'graduated'], r.status || 'active', v => ({ active: L('Enrolled', 'ملتحق', 'Inscrit'), left: L('Left the school', 'غادر المدرسة', 'Parti'), graduated: L('Graduated', 'تخرّج', 'Diplômé') }[v]))}
  <div class="formgrid">${formInput(L('Parent or guardian', 'ولي الأمر', 'Parent ou tuteur'), 'rGuardian', r.guardian || '', 'text', 'maxlength="100"')}${formInput(L('Guardian phone', 'هاتف ولي الأمر', 'Téléphone du tuteur'), 'rPhone', r.phone || '', 'tel', 'maxlength="30"')}</div>
  <div class="field"><label for="rNotes">${L('Office notes', 'ملاحظات الإدارة', 'Notes administratives')}</label><textarea id="rNotes" maxlength="1000">${esc(r.notes || '')}</textarea><span class="hint">${L('Only the school admin sees this record.', 'هذا الملف يراه مدير المدرسة فقط.', 'Visible uniquement par l’administration.')}</span></div>
  <div class="row"><button onclick="saveRecord('${esc(id)}')">${t('save')}</button><button class="secondary" onclick="closeModal()">${t('cancel')}</button></div>`);
}
async function saveRecord(id) {
  const d = { studentNo: val('rNo').trim().slice(0, 30), enrolled: val('rJoined'), status: val('rStatus') || 'active', guardian: val('rGuardian').trim().slice(0, 100), phone: val('rPhone').trim().slice(0, 30), notes: val('rNotes').slice(0, 1000), updatedBy: uid(), updatedAt: F.serverTimestamp() };
  closeModal();
  if (await guard(() => F.setDoc(sdoc('records', id), d))) { recCache[id] = d; notify(t('saved')); }
}
async function exportRecords() {
  let recs = {};
  try { (await F.getDocs(scol('records'))).forEach(d => { recs[d.id] = d.data(); }); } catch (e) { return notify(t('loadErr')); }
  const q = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const rows = [['Name', 'Email', 'Grade', 'Class', 'Student number', 'Enrolled', 'Status', 'Guardian', 'Guardian phone', 'Approved'].map(q).join(',')];
  filtered(S.users).filter(u => u.role === 'student').sort((a, b) => String(a.grade + a.class + a.name).localeCompare(String(b.grade + b.class + b.name))).forEach(u => { const r = recs[u.id] || {}; rows.push([u.name, u.email, u.grade, u.class, r.studentNo, r.enrolled, r.status || 'active', r.guardian, r.phone, u.approved ? 'yes' : 'no'].map(q).join(',')); });
  download('roots-student-records.csv', rows.join('\r\n'), 'text/csv');
}

/* ---------- staff hours and pay (like the timesheets in an ERP) ----------
   Each school sets its own work types (classes, meetings, training, anything it adds), each paid per hour, half hour,
   quarter hour, a number of minutes it picks, or per session. Classes on the timetable count by themselves once they
   end (for the substitute covering that day, if any); staff add other hours, which wait for approval. Only the school's
   admins, the HR people they choose and each staff member see that person's hours and pay. The app only counts. */
const tr = k => t(k);
let hrPeriod = 'week', hrFrom = '', hrTo = '', hrOpen = null, hrSetup = false, hrBaseKey = '', hrKey = '', hrUnsubs = [], hrBaseUnsubs = [];
let S_hrTT = null, S_hrTypes = null, S_hrPay = {}, S_hrMine = null, S_hrHours = [], S_hrStaff = { t: [], a: [] }, hrRows = null, hrEdit = null, hrSynced = '';
const hrCfg = () => (school && school.hours) || {};
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch (e) { return 'UTC'; } };
const hrTz = () => hrCfg().tz || deviceTz();
const isHrPerson = () => isTeacher() && (hrCfg().hr || []).includes(uid());
const hoursMgr = () => isAdmin() || isHrPerson();
const hoursOn = () => !!hrCfg().on || hoursMgr();
function nowIn(tz) {
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map(x => [x.type, x.value]));
    return { day: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
  } catch (e) { const d = new Date(); return { day: ymd(d), time: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }; }
}
const CURRENCIES = ['EGP', 'USD', 'EUR', 'GBP', 'KWD', 'SAR', 'AED', 'QAR', 'BHD', 'OMR', 'JOD', 'MAD', 'TND', 'DZD', 'LYD', 'SDG', 'TRY', 'PKR', 'INR', 'BDT', 'MYR', 'IDR', 'NGN', 'KES', 'ZAR', 'CAD', 'AUD', 'NZD', 'SGD', 'CHF', 'SEK', 'NOK', 'DKK'];
const EURO = ['AT', 'BE', 'CY', 'DE', 'EE', 'ES', 'FI', 'FR', 'GR', 'HR', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PT', 'SI', 'SK'];
const countryCur = c => ({ EG: 'EGP', KW: 'KWD', SA: 'SAR', AE: 'AED', QA: 'QAR', BH: 'BHD', OM: 'OMR', JO: 'JOD', MA: 'MAD', TN: 'TND', DZ: 'DZD', TR: 'TRY', GB: 'GBP', PK: 'PKR', IN: 'INR', MY: 'MYR', ID: 'IDR', NG: 'NGN', KE: 'KES', ZA: 'ZAR', CA: 'CAD', AU: 'AUD', NZ: 'NZD', SG: 'SGD', CH: 'CHF' })[c] || (EURO.includes(c) ? 'EUR' : 'USD');
const hrCur = () => hrCfg().currency || countryCur(school && school.country);
const fmtMoney = (n, cur = hrCur()) => { try { return new Intl.NumberFormat(lang === 'ar' ? 'ar-EG' : lang, { style: 'currency', currency: cur, maximumFractionDigits: 2 }).format(Number(n) || 0); } catch (e) { return (Number(n) || 0).toFixed(2) + ' ' + cur; } };
const hrsLabel = m => `${HR.hoursText(m)} ${L('h', 'س', 'h')}`;
const unitLabel = (u, n) => ({ hour: L('Per hour', 'بالساعة', 'Par heure'), half: L('Per half hour', 'بنصف الساعة', 'Par demi-heure'), quarter: L('Per 15 minutes', 'بربع الساعة', 'Par 15 minutes'), minutes: L(`Per ${n || 'set'} minutes`, `لكل ${n || '…'} دقيقة`, `Par ${n || '…'} minutes`), session: L('Per session (any length)', 'بالجلسة (أيّاً كانت مدتها)', 'Par séance (toute durée)') })[u] || u;
const roundLabel = r => ({ exact: L('Exact time', 'الوقت الفعلي بالضبط', 'Temps exact'), up: L('Every started unit counts', 'كل وحدة بدأت تُحتسب كاملة', 'Toute unité commencée compte'), down: L('Whole units only', 'الوحدات الكاملة فقط', 'Unités entières seulement') })[r] || r;
const wkName = i => dayName(i);
function hrRange() {
  const ws = Number(hrCfg().weekStart) || 0, d = nowIn(hrTz()).day;
  if (hrPeriod === 'lastweek') return HR.weekRange(d, ws, -1);
  if (hrPeriod === 'month') return HR.monthRange(d, 0);
  if (hrPeriod === 'lastmonth') return HR.monthRange(d, -1);
  if (hrPeriod === 'custom' && hrFrom && hrTo && hrFrom <= hrTo) return { from: hrFrom, to: HR.daysBetween(hrFrom, hrTo).slice(-1)[0] || hrTo };
  return HR.weekRange(d, ws, 0);
}
function stopHours() { hrUnsubs.concat(hrBaseUnsubs).forEach(u => { try { u(); } catch (e) {} }); hrUnsubs = []; hrBaseUnsubs = []; hrBaseKey = ''; hrKey = ''; hrSynced = ''; }
function ensureHours() {
  const mgr = hoursMgr(), base = `${sid()}|${uid()}|${mgr}`, r = hrRange(), key = `${base}|${r.from}|${r.to}`;
  const hsub = (arr, q, fn) => arr.push(snap(q, s => { fn(s); softRender(); }, onErr));
  if (hrBaseKey !== base) {
    hrBaseUnsubs.forEach(u => { try { u(); } catch (e) {} }); hrBaseUnsubs = []; hrBaseKey = base; S_hrTypes = null; S_hrPay = {}; S_hrMine = null; S_hrTT = null; S_hrStaff = { t: [], a: [] }; hrKey = '';
    hsub(hrBaseUnsubs, scol('workTypes'), s => { S_hrTypes = list(s).sort((a, b) => (a.order || 0) - (b.order || 0)); });
    if (mgr) {
      hsub(hrBaseUnsubs, scol('staffPay'), s => { S_hrPay = Object.fromEntries(list(s).map(x => [x.id, x])); syncEff(); });
      // HR teachers load the whole timetable only here (teachers otherwise load just their own classes).
      if (!isAdmin()) hsub(hrBaseUnsubs, F.query(scol('timetable'), F.limit(300)), s => { S_hrTT = list(s); });
      if (!isAdmin()) for (const role of ['teacher', 'admin']) hsub(hrBaseUnsubs, F.query(F.collection(fb.fs, 'users'), F.where('schoolId', '==', sid()), F.where('role', '==', role)), s => { S_hrStaff[role[0]] = list(s); });
    } else hrBaseUnsubs.push(snap(sdoc('staffPay', uid()), d => { S_hrMine = d.exists() ? d.data() : {}; softRender(); }, onErr));
  }
  if (hrKey !== key) {
    hrUnsubs.forEach(u => { try { u(); } catch (e) {} }); hrUnsubs = []; hrKey = key; S_hrHours = [];
    if (mgr) hsub(hrUnsubs, F.query(scol('hours'), F.where('date', '>=', r.from), F.where('date', '<=', r.to), F.limit(3000)), s => { S_hrHours = list(s); });
    else { const parts = {}; HR.monthsIn(r.from, r.to).forEach(m => hsub(hrUnsubs, F.query(scol('hours'), F.where('staffId', '==', uid()), F.where('month', '==', m)), s => { parts[m] = list(s); S_hrHours = Object.values(parts).flat(); })); }
  }
}
const hrStaffList = () => (isAdmin() ? staffPeople() : [...S_hrStaff.t, ...S_hrStaff.a].filter(u => u.approved).sort((a, b) => String(a.name).localeCompare(String(b.name))));
const hrRates = id => hoursMgr() ? { own: (S_hrPay[id] || {}).rates, school: (S_hrPay._school || {}).rates } : { own: (S_hrMine || {}).eff };
const autoType = () => (S_hrTypes || []).find(x => x.auto);
const typeName = id => ((S_hrTypes || []).find(x => x.id === id) || {}).name;
function subDays() {
  const out = {};
  const tz = hrTz(), dayIn = ms => { try { return new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(new Date(ms)); } catch (e) { return ymd(new Date(ms)); } };
  (S.courses || []).forEach(c => { const l = Object.entries(c.subs || {}).map(([id, s]) => ({ id, name: s.name || '', fromDay: dayIn(tsMs(s.from)), lastDay: dayIn(tsMs(s.until) - 1) })); if (l.length) out[c.id] = l; });
  return out;
}
function hrEntries() {
  const r = hrRange(), n = nowIn(hrTz()), at = autoType();
  const auto = at ? HR.timetableHours({ timetable: isHrPerson() && S_hrTT ? S_hrTT : S.timetable, courses: S.courses, subs: subDays(), from: r.from, to: r.to, nowDay: n.day, nowTime: n.time, typeId: at.id }) : [];
  let all = HR.mergeEntries(auto, S_hrHours).filter(e => e.date >= r.from && e.date <= r.to);
  if (!hoursMgr()) all = all.filter(e => e.staffId === uid());
  return all;
}
// Each person's own copy of their rates (their own rate, else the school's), so they can see their pay
// without seeing anyone else's. Written only when it changed.
async function syncEff() {
  if (!hoursMgr() || !S_hrTypes) return;
  const staff = hrStaffList(), sig = JSON.stringify([S_hrTypes.map(t => t.id), S_hrPay, staff.map(u => u.id)]);
  if (hrSynced === sig) return; hrSynced = sig;
  const school0 = (S_hrPay._school || {}).rates || {};
  for (const u of staff) {
    const d = S_hrPay[u.id] || {}, eff = {};
    S_hrTypes.forEach(t => { const v = HR.rateFor(t.id, d.rates, school0); if (v !== null) eff[t.id] = v; });
    if (JSON.stringify(eff) !== JSON.stringify(d.eff || {}) || (u.name && d.name !== u.name))
      try { await F.setDoc(sdoc('staffPay', u.id), { name: String(u.name || '').slice(0, 100), rates: d.rates || {}, eff, updatedBy: uid(), updatedAt: F.serverTimestamp() }); } catch (e) { console.warn('pay', e); }
  }
}
function hrPeriodBar() {
  const r = hrRange(), b = (k, l) => `<button class="${hrPeriod === k ? '' : 'secondary'} tablebtn" onclick="setHrPeriod('${k}')">${l}</button>`;
  return `<div class="panel" style="margin-bottom:14px"><div class="row">${b('week', L('This week', 'هذا الأسبوع', 'Cette semaine'))}${b('lastweek', L('Last week', 'الأسبوع الماضي', 'Semaine dernière'))}${b('month', L('This month', 'هذا الشهر', 'Ce mois'))}${b('lastmonth', L('Last month', 'الشهر الماضي', 'Mois dernier'))}
  <span class="row" style="gap:6px"><input type="date" id="hrF" value="${esc(hrPeriod === 'custom' ? hrFrom : r.from)}" style="width:auto" aria-label="${L('From', 'من', 'Du')}"> – <input type="date" id="hrT" value="${esc(hrPeriod === 'custom' ? hrTo : r.to)}" style="width:auto" aria-label="${L('To', 'إلى', 'Au')}"><button class="secondary tablebtn" onclick="setHrCustom()">${L('Show', 'عرض', 'Afficher')}</button></span></div>
  <p class="hint" style="margin:8px 0 0">${esc(fmtDate(r.from))} – ${esc(fmtDate(r.to))} · ${L('Time zone', 'المنطقة الزمنية', 'Fuseau')}: ${esc(hrTz())}</p></div>`;
}
function setHrPeriod(k) { hrPeriod = k; render(); }
function setHrCustom() { const f = val('hrF'), to = val('hrT'); if (!f || !to || f > to) return notify(L('Choose a start date before the end date.', 'اختاري تاريخ بداية قبل تاريخ النهاية.', 'Choisissez un début avant la fin.')); if (HR.daysBetween(f, to).length > 186) return notify(L('Choose up to six months at a time.', 'اختاري ستة أشهر كحد أقصى في المرة.', 'Six mois au plus.')); hrPeriod = 'custom'; hrFrom = f; hrTo = to; render(); }
function hoursPage() {
  ensureHours();
  const mgr = hoursMgr();
  if (mgr && hrSetup) return hoursSetupView();
  if (mgr && hrOpen) return hoursPersonView(hrOpen);
  const title = mgr ? L('Staff hours', 'ساعات العاملين', 'Heures du personnel') : L('My hours', 'ساعاتي', 'Mes heures');
  const btns = `<div class="row"><button onclick="editHours()">+ ${mgr ? L('Add hours', 'إضافة ساعات', 'Ajouter des heures') : L('Log my hours', 'تسجيل ساعاتي', 'Saisir mes heures')}</button>${mgr ? `<button class="secondary" onclick="exportHours()">⬇ ${L('Download', 'تنزيل', 'Télécharger')} (CSV)</button><button class="secondary" onclick="openHrSetup()">⚙ ${L('Work types and pay', 'أنواع العمل والأجور', 'Types de travail et paie')}</button>` : ''}</div>`;
  const desc = mgr ? L('Hours from the timetable and what staff add, with what each person is owed. The app only counts; it makes no payments.', 'الساعات من الجدول وما يضيفه العاملون، مع المستحق لكل شخص. التطبيق يحسب فقط ولا يدفع شيئاً.', 'Heures de l’emploi du temps et celles ajoutées, avec ce qui est dû. L’application compte seulement, elle ne paie pas.')
    : L('Your classes from the timetable count by themselves. Add meetings and other work here; your school approves them.', 'تُحتسب حصصك من الجدول تلقائياً. أضيفي هنا الاجتماعات والأعمال الأخرى، وتعتمدها المدرسة.', 'Vos cours de l’emploi du temps comptent d’eux-mêmes. Ajoutez ici réunions et autres travaux ; l’école les approuve.');
  if (S_hrTypes === null) return viewTitle(title, desc) + `<div class="panel empty">${tr('loading')}</div>`;
  if (!S_hrTypes.length) return viewTitle(title, desc) + (mgr ? `<div class="panel"><h2>${L('Set up staff hours', 'إعداد ساعات العاملين', 'Configurer les heures')}</h2><p>${L('Choose the kinds of work your school pays for and how each is paid. Classes on the timetable can count by themselves.', 'اختاري أنواع العمل التي تدفع المدرسة مقابلها وطريقة احتساب كل منها. يمكن أن تُحتسب حصص الجدول تلقائياً.', 'Choisissez les types de travail payés et leur mode de calcul. Les cours de l’emploi du temps peuvent compter d’eux-mêmes.')}</p><button onclick="openHrSetup()">${L('Set up', 'ابدئي الإعداد', 'Configurer')}</button></div>` : `<div class="panel empty">${L('Your school hasn’t set up staff hours yet.', 'لم تُعدّ مدرستك ساعات العاملين بعد.', 'Votre école n’a pas encore configuré les heures.')}</div>`);
  const es = hrEntries(), sum = HR.summarize(es, S_hrTypes, hrRates), tot = k => sum.reduce((x, p) => x + p[k], 0);
  const waiting = es.filter(e => e.status === 'pending');
  const cards = `<div class="cards"><div class="card"><div class="metric">${hrsLabel(tot('minutes'))}</div><div class="muted">${L('Counted hours', 'ساعات محتسبة', 'Heures comptées')}</div></div>
    <div class="card"><div class="metric">${mgr || S_hrMine && S_hrMine.eff ? fmtMoney(tot('owed')) : '—'}</div><div class="muted">${mgr ? L('Owed to staff', 'المستحق للعاملين', 'Dû au personnel') : L('Your pay for these hours', 'أجرك عن هذه الساعات', 'Votre paie pour ces heures')}</div></div>
    <div class="card"><div class="metric">${hrsLabel(tot('waitMin'))}</div><div class="muted">${L('Waiting for approval', 'بانتظار الاعتماد', 'En attente d’approbation')}</div></div>
    <div class="card"><div class="metric">${mgr ? sum.length : es.filter(e => e.status !== 'skipped').length}</div><div class="muted">${mgr ? L('Staff with hours', 'عاملون لهم ساعات', 'Personnes avec des heures') : L('Entries', 'السجلات', 'Saisies')}</div></div></div>`;
  const emailNote = hrCfg().email ? `<p class="hint">✉ ${L(`Every ${wkName(Number(hrCfg().weekStart) || 0)} morning, each staff member gets their own summary of last week by email, and HR get everyone’s.`, `صباح كل ${wkName(Number(hrCfg().weekStart) || 0)} يصل كلَّ عامل ملخص ساعاته للأسبوع الماضي بالبريد، ويصل الموارد البشرية ملخص الجميع.`, `Chaque ${wkName(Number(hrCfg().weekStart) || 0)} matin, chacun reçoit son résumé de la semaine passée par e-mail, et les RH celui de tous.`)}</p>` : '';
  if (!mgr) {
    const me0 = sum[0] || { byType: {} }, eff = (S_hrMine || {}).eff;
    return viewTitle(title, desc, btns) + hrPeriodBar() + cards + emailNote
      + (!eff ? `<p class="hint">${L('Your school hasn’t set your pay yet, so only hours show.', 'لم تحدد المدرسة أجرك بعد، لذلك تظهر الساعات فقط.', 'L’école n’a pas encore fixé votre paie : seules les heures s’affichent.')}</p>` : '')
      + `<div class="panel"><h2>${L('By type of work', 'حسب نوع العمل', 'Par type de travail')}</h2>${typeTable(me0, eff ? { own: eff } : null)}</div><div style="height:14px"></div>`
      + `<div class="panel"><h2>${L('Your entries', 'سجلاتك', 'Vos saisies')}</h2>${entryTable(es, false)}</div>`;
  }
  return viewTitle(title, desc, btns) + hrPeriodBar() + cards + emailNote
    + (waiting.length ? `<div class="notice row space"><span>${L('Hours waiting for your approval', 'ساعات بانتظار اعتمادك', 'Heures à approuver')}: <b>${waiting.length}</b> (${hrsLabel(waiting.reduce((x, e) => x + (Number(e.minutes) || 0), 0))})</span><button class="tablebtn" onclick="approveAllHours()">✓ ${L('Approve all', 'اعتماد الكل', 'Tout approuver')}</button></div>` : '')
    + `<div class="panel scroll"><table><thead><tr><th>${L('Staff member', 'العامل', 'Personne')}</th><th>${L('Hours', 'الساعات', 'Heures')}</th><th>${L('By type', 'حسب النوع', 'Par type')}</th><th>${L('Owed', 'المستحق', 'Dû')}</th><th>${L('Waiting', 'بالانتظار', 'En attente')}</th></tr></thead><tbody>
    ${sum.map(p => `<tr style="cursor:pointer" onclick="openHrPerson('${esc(p.staffId)}')"><td><b>${esc(p.name || staffNameOf(p.staffId))}</b></td><td>${hrsLabel(p.minutes)}</td><td>${Object.entries(p.byType).filter(([, b]) => b.minutes).map(([k, b]) => `${esc(typeName(k) || '—')} ${hrsLabel(b.minutes)}`).join(' · ')}</td><td>${fmtMoney(p.owed)}${p.unpriced ? ` <span class="pill gold">${L('rate missing', 'أجر غير محدد', 'taux manquant')}</span>` : ''}</td><td>${p.waitMin ? hrsLabel(p.waitMin) : ''}</td></tr>`).join('') || `<tr><td colspan="5" class="empty">${L('No hours in these dates yet.', 'لا توجد ساعات في هذه الفترة بعد.', 'Aucune heure sur ces dates.')}</td></tr>`}</tbody></table>
    ${!autoType() ? `<p class="hint">${L('Tip: in Work types and pay, choose which type counts timetable classes by themselves.', 'تلميح: في «أنواع العمل والأجور» اختاري النوع الذي تُحتسب به حصص الجدول تلقائياً.', 'Astuce : dans Types de travail et paie, choisissez le type qui compte les cours de l’emploi du temps.')}</p>` : ''}</div>`;
}
const staffNameOf = id => (hrStaffList().find(u => u.id === id) || {}).name || (S_hrPay[id] || {}).name || L('Staff member', 'عامل', 'Personne');
function typeTable(p, rates) {
  const rows = (S_hrTypes || []).map(t => { const b = (p.byType || {})[t.id] || { minutes: 0, units: 0, pay: 0, waitMin: 0 }, rate = rates ? HR.rateFor(t.id, rates.own, rates.school) : null; return { t, b, rate }; }).filter(x => x.b.minutes || x.b.waitMin || x.rate !== null);
  return rows.length ? `<div class="scroll"><table><thead><tr><th>${L('Type', 'النوع', 'Type')}</th><th>${L('Rate', 'الأجر', 'Taux')}</th><th>${L('Hours', 'الساعات', 'Heures')}</th><th>${L('Pay', 'المبلغ', 'Montant')}</th></tr></thead><tbody>${rows.map(({ t, b, rate }) => `<tr><td>${esc(t.name)}${t.auto ? ' 🗓' : ''}</td><td>${rate === null ? '—' : fmtMoney(rate)}<div class="hint">${esc(unitLabel(t.unit, t.unitMin))}</div></td><td>${hrsLabel(b.minutes)}<div class="hint">${b.units} ${L('units', 'وحدة', 'unités')}</div>${b.waitMin ? `<div class="hint">+${hrsLabel(b.waitMin)} ${L('waiting', 'بالانتظار', 'en attente')}</div>` : ''}</td><td>${rate === null ? '—' : fmtMoney(b.pay)}</td></tr>`).join('')}</tbody></table></div>` : `<p class="hint">—</p>`;
}
const hrStatusPill = e => e.status === 'pending' ? `<span class="pill gold">${L('Waiting', 'بالانتظار', 'En attente')}</span>` : e.status === 'skipped' ? `<span class="pill red">${L('Not counted', 'غير محتسبة', 'Non comptée')}</span>` : `<span class="pill">${e.auto && !e.edited ? L('From the timetable', 'من الجدول', 'Emploi du temps') : L('Approved', 'معتمدة', 'Approuvée')}</span>`;
function tzNote(e) {
  const z = e.tz || hrTz(); if (z === hrTz() || !e.start) return z === hrTz() ? '' : esc(z);
  try { // the same moment in the school's time zone
    const [y, m, d] = e.date.split('-').map(Number), [h, mi] = e.start.split(':').map(Number), guess = Date.UTC(y, m - 1, d, h, mi);
    const off = tz => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(guess)).map(x => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - guess; };
    const at = new Date(guess - off(z)), p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: hrTz(), hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value]));
    return `${esc(z)} = ${fmtTime(p.hour + ':' + p.minute)} ${esc(hrTz())}`;
  } catch (er) { return esc(z); }
}
function entryTable(es, mgr) {
  hrRows = es;
  if (!es.length) return `<p class="hint">${L('No hours in these dates yet.', 'لا توجد ساعات في هذه الفترة بعد.', 'Aucune heure sur ces dates.')}</p>`;
  return `<div class="scroll"><table><thead><tr><th>${L('When', 'متى', 'Quand')}</th><th>${L('Work', 'العمل', 'Travail')}</th><th>${L('Pay', 'المبلغ', 'Montant')}</th><th class="no-print"></th></tr></thead><tbody>${es.map((e, i) => {
    const pay = HR.payOf(e, S_hrTypes, hrRates), canEdit = mgr || (e.source !== 'timetable' && e.status === 'pending' && e.staffId === uid());
    return `<tr><td><b>${esc(fmtDate(e.date))}</b>${e.start ? `<div class="hint">${fmtTime(e.start)}–${fmtTime(HR.endTime(e.start, e.minutes))}</div>` : ''}${tzNote(e) ? `<div class="hint">${tzNote(e)}</div>` : ''}</td>
    <td>${esc(typeName(e.typeId) || e.typeName || '—')} · <b>${hrsLabel(e.minutes)}</b>${e.auto ? `<div class="hint">🗓 ${esc(e.title || '')} ${esc(e.grade || '')} ${esc(e['class'] || '')}${e.cover ? ' · ' + L('substitute', 'بديلة', 'remplaçant') : ''}</div>` : ''}${e.note ? `<div class="hint">${esc(e.note)}</div>` : ''}</td>
    <td>${e.status === 'skipped' || pay === null ? '—' : fmtMoney(pay)}<div style="margin-top:4px">${hrStatusPill(e)}</div></td>
    <td class="no-print">${mgr && e.status === 'pending' ? `<button class="tablebtn" onclick="approveHours(${i})" aria-label="${tr('approve')}">✓</button> ` : ''}${canEdit ? `<button class="tablebtn secondary" onclick="editHours(${i})">${tr('edit')}</button>` : ''}</td></tr>`;
  }).join('')}</tbody></table></div>`;
}
function openHrPerson(id) { hrOpen = id; render(); window.scrollTo(0, 0); }
function hoursPersonView(id) {
  const es = hrEntries().filter(e => e.staffId === id), p = HR.summarize(es, S_hrTypes, hrRates)[0] || { byType: {}, minutes: 0, owed: 0, waitMin: 0 }, own = (S_hrPay[id] || {}).rates || {}, sch = (S_hrPay._school || {}).rates || {};
  return viewTitle(esc(staffNameOf(id)), L('Hours and pay', 'الساعات والأجر', 'Heures et paie'), `<div class="row"><button class="secondary" onclick="openHrPerson(null)">← ${L('All staff', 'كل العاملين', 'Tout le personnel')}</button><button onclick="editHours(null,'${esc(id)}')">+ ${L('Add hours', 'إضافة ساعات', 'Ajouter des heures')}</button></div>`)
    + hrPeriodBar()
    + `<div class="cards"><div class="card"><div class="metric">${hrsLabel(p.minutes)}</div><div class="muted">${L('Counted hours', 'ساعات محتسبة', 'Heures comptées')}</div></div><div class="card"><div class="metric">${fmtMoney(p.owed)}</div><div class="muted">${L('Owed', 'المستحق', 'Dû')}</div></div><div class="card"><div class="metric">${hrsLabel(p.waitMin)}</div><div class="muted">${L('Waiting for approval', 'بانتظار الاعتماد', 'En attente d’approbation')}</div></div><div class="card"><div class="metric">${es.filter(e => e.auto && e.status !== 'skipped').length}</div><div class="muted">${L('Classes from the timetable', 'حصص من الجدول', 'Cours de l’emploi du temps')}</div></div></div>`
    + `<div class="panel"><h2>${L('By type of work', 'حسب نوع العمل', 'Par type de travail')}</h2>${typeTable(p, { own, school: sch })}</div><div style="height:14px"></div>`
    + `<div class="panel"><h2>${L('Their rates', 'أجوره', 'Ses taux')}</h2><p class="hint">${L('Leave a box empty to use the school’s rate. Only you, HR and this person see these.', 'اتركي الخانة فارغة لاستخدام أجر المدرسة. لا يرى هذه الأجور إلا أنتِ والموارد البشرية وهذا الشخص.', 'Laissez vide pour le taux de l’école. Visible par vous, les RH et cette personne seulement.')}</p>
    <div class="formgrid">${S_hrTypes.map(t => formInput(`${t.name} · ${unitLabel(t.unit, t.unitMin)} (${hrCur()})`, 'pr_' + t.id, own[t.id] ?? '', 'number', `min="0" step="0.01" placeholder="${sch[t.id] ?? ''}"`)).join('')}</div><button onclick="savePersonRates('${esc(id)}')">${tr('save')}</button></div><div style="height:14px"></div>`
    + `<div class="panel"><h2>${L('Entries', 'السجلات', 'Saisies')}</h2>${entryTable(es, true)}</div>`;
}
const numOrNull = v => { const s = String(v ?? '').trim(); if (!s) return null; const n = Number(s); return isFinite(n) && n >= 0 && n <= 1e6 ? Math.round(n * 100) / 100 : NaN; };
async function savePersonRates(id) {
  const rates = {};
  for (const t of S_hrTypes) { const n = numOrNull(val('pr_' + t.id)); if (Number.isNaN(n)) return notify(L('Rates must be numbers of 0 or more.', 'يجب أن تكون الأجور أرقاماً من صفر فأكثر.', 'Les taux doivent être des nombres positifs.')); if (n !== null) rates[t.id] = n; }
  const d = S_hrPay[id] || {}, eff = {}; S_hrTypes.forEach(t => { const v = HR.rateFor(t.id, rates, (S_hrPay._school || {}).rates); if (v !== null) eff[t.id] = v; });
  if (await guard(() => F.setDoc(sdoc('staffPay', id), { name: String(staffNameOf(id)).slice(0, 100), rates, eff, updatedBy: uid(), updatedAt: F.serverTimestamp() }))) { logAct('pay rates', `${staffNameOf(id)}: rates changed`); notify(tr('saved')); }
  void d;
}
// Add or change hours. A class from the timetable is changed by saving the school's own copy of it (or marking it
// as not counted); staff can change only their own added hours while they wait for approval.
function editHours(i, forId) {
  const e = i === null || i === undefined ? null : hrRows[i], mgr = hoursMgr();
  hrEdit = e ? { id: e.auto ? '' : e.id, key: e.auto ? e.key : '', e } : { id: '', key: '', e: null };
  const x = e || { staffId: forId || (mgr ? '' : uid()), typeId: ((S_hrTypes || []).find(t => !t.auto) || (S_hrTypes || [])[0] || {}).id, date: nowIn(hrTz()).day, start: '', minutes: 60, tz: hrTz(), note: '' };
  const staff = hrStaffList(), tzs = [...new Set([hrTz(), deviceTz(), x.tz || '', ...(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [])].filter(Boolean))];
  const durs = []; for (let m = 15; m <= 720; m += 15) durs.push(m); if (!durs.includes(Number(x.minutes))) durs.push(Number(x.minutes)); durs.sort((a, b) => a - b);
  const types = (S_hrTypes || []).filter(t => !e || !e.auto || true);
  modal(`<h2>${e ? (e.auto ? L('Class from the timetable', 'حصة من الجدول', 'Cours de l’emploi du temps') : L('Change hours', 'تعديل الساعات', 'Modifier les heures')) : L('Add hours', 'إضافة ساعات', 'Ajouter des heures')}</h2>
  ${e && e.auto ? `<p class="hint">🗓 ${esc(e.title || '')} ${esc(e.grade || '')} ${esc(e['class'] || '')}</p>` : ''}
  ${mgr && !(e && e.auto) ? formSelect(L('Staff member', 'العامل', 'Personne'), 'heStaff', ['', ...staff.map(u => u.id), ...(x.staffId && !staff.some(u => u.id === x.staffId) ? [x.staffId] : [])], x.staffId, v => v ? (staff.find(u => u.id === v) ? staffName(staff.find(u => u.id === v)) : (x.staffName || staffNameOf(v))) : '—') : ''}
  <div class="formgrid">${formSelect(L('Type of work', 'نوع العمل', 'Type de travail'), 'heType', types.map(t => t.id), x.typeId, v => { const t = types.find(y => y.id === v); return t.name + ' · ' + unitLabel(t.unit, t.unitMin); })}
  ${formInput(tr('date'), 'heDate', x.date, 'date')}
  ${formInput(L('Start time', 'وقت البدء', 'Début'), 'heStart', x.start || '', 'time')}
  ${formSelect(L('How long', 'المدة', 'Durée'), 'heDur', durs.map(String), String(x.minutes || 60), v => hrsLabel(Number(v)))}</div>
  ${formSelect(L('Time zone', 'المنطقة الزمنية', 'Fuseau horaire'), 'heTz', tzs, x.tz || hrTz())}
  ${formInput(L('Note (optional)', 'ملاحظة (اختياري)', 'Note (facultatif)'), 'heNote', x.note || '', 'text', 'maxlength="300"')}
  ${!mgr ? `<p class="hint">${L('Your school approves hours you add before they count.', 'تعتمد المدرسة الساعات التي تضيفينها قبل احتسابها.', 'L’école approuve vos heures avant qu’elles comptent.')}</p>` : ''}
  <div class="row"><button onclick="saveHours()">${tr('save')}</button><button class="secondary" onclick="closeModal()">${tr('cancel')}</button>
  ${e && e.auto && e.status !== 'skipped' ? `<button class="warn" onclick="skipClass()">${L('Didn’t happen, don’t count', 'لم تتم، لا تُحتسب', 'N’a pas eu lieu')}</button>` : ''}
  ${e && e.auto && e.edited ? `<button class="secondary" onclick="resetClass()">${L('Back to the timetable', 'العودة إلى الجدول', 'Revenir à l’emploi du temps')}</button>` : ''}
  ${e && !e.auto ? `<button class="warn" onclick="deleteHours()">${tr('del')}</button>` : ''}</div>`);
}
function hoursForm() {
  const mgr = hoursMgr(), e0 = hrEdit && hrEdit.e, staffId = mgr ? (e0 && e0.auto ? e0.staffId : val('heStaff')) : uid(), ty = (S_hrTypes || []).find(t => t.id === val('heType')), date = val('heDate'), start = val('heStart'), minutes = Number(val('heDur'));
  if (!staffId) return notify(L('Choose the staff member.', 'اختاري العامل.', 'Choisissez la personne.'));
  if (!ty) return notify(L('Choose the type of work.', 'اختاري نوع العمل.', 'Choisissez le type de travail.'));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return notify(L('Choose the date.', 'اختاري التاريخ.', 'Choisissez la date.'));
  if (start && !/^\d{2}:\d{2}$/.test(start)) return notify(L('Choose the start time.', 'اختاري وقت البدء.', 'Choisissez l’heure.'));
  if (!(minutes >= 1 && minutes <= 1440)) return notify(L('Choose how long.', 'اختاري المدة.', 'Choisissez la durée.'));
  const u = hrStaffList().find(x => x.id === staffId), e = hrEdit && hrEdit.e;
  return { staffId, staffName: String((u && u.name) || (e && e.staffId === staffId && e.staffName) || (staffId === uid() ? me.name : staffNameOf(staffId)) || '').slice(0, 100), typeId: ty.id, typeName: String(ty.name).slice(0, 60), date, month: date.slice(0, 7), start, minutes: Math.round(minutes), tz: (val('heTz') || hrTz()).slice(0, 60), note: val('heNote').trim().slice(0, 300) };
}
async function saveHours() {
  const d = hoursForm(); if (!d) return;
  const mgr = hoursMgr(), e = hrEdit && hrEdit.e, stamp = { updatedBy: uid(), updatedAt: F.serverTimestamp() };
  let ok;
  if (hrEdit.key) ok = await guard(() => F.setDoc(sdoc('hours', 'tt_' + hrEdit.key), { ...d, source: 'timetable', key: hrEdit.key, ttId: e.ttId || '', courseId: e.courseId || '', status: 'approved', createdBy: (e.edited && e.createdBy) || uid(), ...stamp }));
  else if (hrEdit.id) ok = await guard(() => F.updateDoc(sdoc('hours', hrEdit.id), { ...d, status: mgr ? (e.status === 'pending' ? 'pending' : 'approved') : 'pending', ...stamp }));
  else ok = await guard(() => F.addDoc(scol('hours'), { ...d, source: 'manual', key: '', ttId: '', courseId: '', status: mgr ? 'approved' : 'pending', createdBy: uid(), ...stamp }));
  if (ok) { closeModal(); if (mgr && d.staffId !== uid()) logAct('hours', `${d.staffName}: ${d.date} ${HR.hoursText(d.minutes)} h ${d.typeName}`); }
}
async function skipClass() {
  const e = hrEdit && hrEdit.e; if (!e) return;
  if (await guard(() => F.setDoc(sdoc('hours', 'tt_' + e.key), { staffId: e.staffId, staffName: String(e.staffName || '').slice(0, 100), typeId: e.typeId, typeName: String(typeName(e.typeId) || '').slice(0, 60), date: e.date, month: e.date.slice(0, 7), start: e.start || '', minutes: Number(e.minutes) || 45, tz: hrTz(), note: '', source: 'timetable', key: e.key, ttId: e.ttId || '', courseId: e.courseId || '', status: 'skipped', createdBy: (e.edited && e.createdBy) || uid(), updatedBy: uid(), updatedAt: F.serverTimestamp() }))) { closeModal(); logAct('hours', `${e.staffName}: ${e.date} class not counted`); }
}
async function resetClass() { const e = hrEdit && hrEdit.e; if (e && await guard(() => F.deleteDoc(sdoc('hours', 'tt_' + e.key)))) closeModal(); }
function deleteHours() { const id = hrEdit && hrEdit.id; if (!id) return; ask(L('Delete these hours?', 'حذف هذه الساعات؟', 'Supprimer ces heures ?'), () => guard(() => F.deleteDoc(sdoc('hours', id)))); }
async function approveHours(i) { const e = hrRows[i]; if (e && e.id && await guard(() => F.updateDoc(sdoc('hours', e.id), { status: 'approved', updatedBy: uid(), updatedAt: F.serverTimestamp() }))) logAct('hours', `${e.staffName}: ${e.date} approved`); }
function approveAllHours() {
  const w = hrEntries().filter(e => e.status === 'pending' && e.id && (!hrOpen || e.staffId === hrOpen));
  ask(L(`Approve ${w.length} entries?`, `اعتماد ${w.length} من السجلات؟`, `Approuver ${w.length} saisies ?`), async () => {
    const r = await Promise.allSettled(w.map(e => F.updateDoc(sdoc('hours', e.id), { status: 'approved', updatedBy: uid(), updatedAt: F.serverTimestamp() })));
    logAct('hours', `${r.filter(x => x.status === 'fulfilled').length} entries approved`);
    if (r.some(x => x.status !== 'fulfilled')) notify(tr('writeErr'));
  });
}
function exportHours() {
  const r = hrRange(), es = hrEntries(), sum = HR.summarize(es, S_hrTypes, hrRates), c = HR.csvCell, cur = hrCur();
  const lines = [[L('Staff hours', 'ساعات العاملين', 'Heures du personnel'), school ? school.name : '', r.from, r.to, cur].map(c).join(','), '',
    [L('Staff member', 'العامل', 'Personne'), L('Counted hours', 'ساعات محتسبة', 'Heures comptées'), L('Owed', 'المستحق', 'Dû'), L('Waiting hours', 'ساعات بالانتظار', 'Heures en attente'), ...S_hrTypes.map(t => t.name + ' (' + L('h', 'س', 'h') + ')')].map(c).join(',')];
  sum.forEach(p => lines.push([p.name || staffNameOf(p.staffId), (p.minutes / 60).toFixed(2), p.owed.toFixed(2), (p.waitMin / 60).toFixed(2), ...S_hrTypes.map(t => (((p.byType[t.id] || {}).minutes || 0) / 60).toFixed(2))].map(c).join(',')));
  lines.push('', [tr('date'), L('Staff member', 'العامل', 'Personne'), L('Start', 'البدء', 'Début'), L('Time zone', 'المنطقة الزمنية', 'Fuseau'), L('Type', 'النوع', 'Type'), L('Minutes', 'الدقائق', 'Minutes'), L('Units', 'الوحدات', 'Unités'), L('Rate', 'الأجر', 'Taux'), L('Pay', 'المبلغ', 'Montant'), tr('status'), L('From', 'المصدر', 'Source'), L('Class', 'الحصة', 'Cours'), L('Note', 'ملاحظة', 'Note')].map(c).join(','));
  es.forEach(e => { const ty = S_hrTypes.find(x => x.id === e.typeId) || { unit: 'hour' }, rr = hrRates(e.staffId), rate = HR.rateFor(e.typeId, rr.own, rr.school); lines.push([e.date, e.staffName || staffNameOf(e.staffId), e.start || '', e.tz || hrTz(), ty.name || e.typeName || '', e.minutes, HR.unitsFor(ty, e.minutes), rate ?? '', e.status === 'skipped' || rate === null ? '' : HR.money(HR.unitsFor(ty, e.minutes) * rate).toFixed(2), e.status, e.auto ? 'timetable' : 'added', e.auto ? `${e.title || ''} ${e.grade || ''} ${e['class'] || ''}`.trim() : '', e.note || ''].map(c).join(',')); });
  download(`staff-hours-${r.from}-to-${r.to}.csv`, lines.join('\r\n'), 'text/csv');
}
// ----- setup: work types, the school's rates, currency, time zone, weekly email, HR people -----
let hrDraft = null;
function openHrSetup() {
  const sch = (S_hrPay._school || {}).rates || {};
  hrDraft = (S_hrTypes || []).length ? S_hrTypes.map(t => ({ ...t, rate: sch[t.id] ?? '' })) : [
    { id: newTypeId(), name: L('Classes', 'الحصص', 'Cours'), unit: 'hour', round: 'exact', auto: true, rate: '' },
    { id: newTypeId(), name: L('Meetings', 'الاجتماعات', 'Réunions'), unit: 'hour', round: 'exact', rate: '' },
    { id: newTypeId(), name: L('Training', 'التدريب', 'Formation'), unit: 'hour', round: 'exact', rate: '' },
    { id: newTypeId(), name: L('Other duties', 'مهام أخرى', 'Autres tâches'), unit: 'half', round: 'up', rate: '' }];
  hrSetup = true; render(); window.scrollTo(0, 0);
}
const newTypeId = () => 'wt' + Math.random().toString(36).slice(2, 10);
function readDraft() {
  hrDraft = hrDraft.map((t, i) => ({ ...t, name: val('wtN' + i).trim().slice(0, 60), unit: val('wtU' + i) || 'hour', unitMin: Number(val('wtM' + i)) || 60, round: val('wtR' + i) || 'exact', rate: val('wtP' + i), auto: (document.getElementById('wtA' + i) || {}).checked || false }));
}
function addTypeRow() { readDraft(); if (hrDraft.length >= 20) return notify(L('Up to 20 types.', '٢٠ نوعاً كحد أقصى.', '20 types au plus.')); hrDraft.push({ id: newTypeId(), name: '', unit: 'hour', round: 'exact', rate: '' }); render(); }
function delTypeRow(i) { readDraft(); hrDraft.splice(i, 1); render(); }
function hoursSetupView() {
  const c = hrCfg(), staff = hrStaffList(), admin = isAdmin();
  return viewTitle(L('Work types and pay', 'أنواع العمل والأجور', 'Types de travail et paie'), L('Your school decides what counts and how it is paid. Changes apply to all dates shown, including past weeks.', 'تقرر مدرستك ما يُحتسب وكيف يُدفع. تنطبق التغييرات على كل التواريخ المعروضة، ومنها الأسابيع الماضية.', 'Votre école décide de ce qui compte et comment. Les changements s’appliquent à toutes les dates affichées.'), `<button class="secondary" onclick="closeHrSetup()">← ${L('Back', 'رجوع', 'Retour')}</button>`)
    + `<div class="panel"><h2>${L('Types of work', 'أنواع العمل', 'Types de travail')}</h2>
    ${hrDraft.map((t, i) => `<div class="item"><div class="formgrid">${formInput(L('Name', 'الاسم', 'Nom'), 'wtN' + i, t.name, 'text', 'maxlength="60"')}${formInput(`${L('School rate', 'أجر المدرسة', 'Taux de l’école')} (${hrCur()})`, 'wtP' + i, t.rate ?? '', 'number', 'min="0" step="0.01"')}
    ${formSelect(L('Paid', 'طريقة الاحتساب', 'Payé'), 'wtU' + i, HR.UNITS, t.unit || 'hour', v => unitLabel(v, v === 'minutes' ? t.unitMin : ''), `onchange="readDraft();render()"`)}${t.unit === 'minutes' ? formInput(L('Minutes in one unit', 'عدد دقائق الوحدة', 'Minutes par unité'), 'wtM' + i, t.unitMin || 60, 'number', 'min="1" max="600" step="1"') : ''}
    ${t.unit === 'session' ? '' : formSelect(L('Rounding', 'التقريب', 'Arrondi'), 'wtR' + i, HR.ROUNDING, t.round || 'exact', roundLabel)}</div>
    <div class="row space"><label class="opt"><input type="radio" name="wtAuto" id="wtA${i}" ${t.auto ? 'checked' : ''}> ${L('Count timetable classes as this type by themselves', 'احتساب حصص الجدول تلقائياً بهذا النوع', 'Compter les cours de l’emploi du temps dans ce type')}</label><button class="tablebtn warn" onclick="delTypeRow(${i})">${tr('del')}</button></div></div>`).join('')}
    <div class="row"><button class="secondary" onclick="addTypeRow()">+ ${L('Add a type', 'إضافة نوع', 'Ajouter un type')}</button><button class="secondary" onclick="noAutoType()">${L('Don’t count timetable classes by themselves', 'عدم احتساب حصص الجدول تلقائياً', 'Ne pas compter l’emploi du temps')}</button></div>
    <p class="hint">${L('Example: classes paid per hour; meetings per half hour with every started half hour counted; a duty paid per session. A class counts once it ends, for the substitute if one covers that day.', 'مثال: الحصص بالساعة، والاجتماعات بنصف الساعة مع احتساب كل نصف ساعة بدأ، ومهمة تُدفع بالجلسة. تُحتسب الحصة بعد انتهائها، وللمعلمة البديلة إن غطّت ذلك اليوم.', 'Exemple : cours à l’heure, réunions à la demi-heure (toute demi-heure commencée), une tâche à la séance. Un cours compte une fois fini, pour le remplaçant s’il y en a un ce jour-là.')}</p></div><div style="height:14px"></div>`
    + `<div class="panel"><h2>${L('Settings', 'الإعدادات', 'Réglages')}</h2>${admin ? `
    <div class="formgrid">${formSelect(L('Currency', 'العملة', 'Devise'), 'hsCur', [...new Set([hrCur(), ...CURRENCIES])], hrCur())}${formSelect(L('School time zone', 'المنطقة الزمنية للمدرسة', 'Fuseau de l’école'), 'hsTz', [...new Set([hrTz(), deviceTz(), ...(Intl.supportedValuesOf ? Intl.supportedValuesOf('timeZone') : [])])], hrTz())}
    ${formSelect(L('Weeks start on', 'يبدأ الأسبوع يوم', 'La semaine commence le'), 'hsWk', ['0', '1', '6'], String(Number(c.weekStart) || 0), v => wkName(Number(v)))}</div>
    <label class="opt"><input type="checkbox" id="hsOn" ${c.on ? 'checked' : ''}> ${L('Teachers see “My hours” and can add their hours', 'يرى المعلمون «ساعاتي» ويمكنهم إضافة ساعاتهم', 'Les enseignants voient « Mes heures » et ajoutent leurs heures')}</label>
    <label class="opt"><input type="checkbox" id="hsEmail" ${c.email ? 'checked' : ''}> ${L('Send the weekly hours email: each staff member gets their own, HR get everyone’s', 'إرسال بريد الساعات الأسبوعي: يصل كل عامل ملخصه، والموارد البشرية ملخص الجميع', 'Envoyer l’e-mail hebdomadaire : chacun reçoit le sien, les RH celui de tous')}</label>
    <h3 style="margin-top:14px">${L('HR', 'الموارد البشرية', 'RH')}</h3><p class="hint">${L('HR people see and approve everyone’s hours and pay here, and get the weekly summary of all staff. School admins always can.', 'يرى أفراد الموارد البشرية ساعات الجميع وأجورهم هنا ويعتمدونها، ويصلهم الملخص الأسبوعي لكل العاملين. مديرو المدرسة يستطيعون ذلك دائماً.', 'Les RH voient et approuvent les heures et paies de tous, et reçoivent le résumé hebdomadaire. Les administrateurs aussi.')}</p>
    <div class="chips">${staff.filter(u => u.role === 'teacher').map(u => `<label class="chip"><input type="checkbox" class="hsHr" value="${esc(u.id)}" ${(c.hr || []).includes(u.id) ? 'checked' : ''}> ${esc(u.name)}</label>`).join('') || `<span class="hint">${L('Teachers you approve show here.', 'يظهر هنا المعلمون الذين تعتمدينهم.', 'Les enseignants approuvés s’affichent ici.')}</span>`}</div>
    ${formInput(L('Other HR email addresses for the weekly summary (up to 3, comma between)', 'عناوين بريد أخرى للموارد البشرية للملخص الأسبوعي (حتى ٣، بينها فاصلة)', 'Autres adresses RH pour le résumé (3 max, séparées par une virgule)'), 'hsHrE', (c.hrEmails || []).join(', '), 'text', 'maxlength="300"')}` : `<p class="hint">${L('Currency, time zone, weekly email and HR are set by the school admin.', 'تضبط مديرة المدرسة العملة والمنطقة الزمنية والبريد الأسبوعي والموارد البشرية.', 'Devise, fuseau, e-mail et RH sont réglés par l’administrateur.')}</p>`}
    <p class="hint">🔒 ${L('Only school admins, HR and each staff member see that person’s hours and pay. The app counts; it never pays anyone.', 'لا يرى ساعات الشخص وأجره إلا مديرو المدرسة والموارد البشرية والشخص نفسه. التطبيق يحسب ولا يدفع لأحد.', 'Seuls les administrateurs, les RH et la personne voient ses heures et sa paie. L’application compte, elle ne paie personne.')}</p>
    <button onclick="saveHrSetup()">${tr('save')}</button></div>`;
}
function noAutoType() { readDraft(); hrDraft.forEach(t => { t.auto = false; }); render(); }
function closeHrSetup() { hrSetup = false; hrDraft = null; render(); }
async function saveHrSetup() {
  readDraft();
  if (!hrDraft.length) return notify(L('Add at least one type of work.', 'أضيفي نوع عمل واحداً على الأقل.', 'Ajoutez au moins un type.'));
  if (hrDraft.some(t => !t.name)) return notify(L('Give every type a name.', 'اكتبي اسماً لكل نوع.', 'Nommez chaque type.'));
  const rates = {};
  for (const t of hrDraft) { const n = numOrNull(t.rate); if (Number.isNaN(n)) return notify(L('Rates must be numbers of 0 or more.', 'يجب أن تكون الأجور أرقاماً من صفر فأكثر.', 'Les taux doivent être des nombres positifs.')); if (n !== null) rates[t.id] = n; if (t.unit === 'minutes' && !(t.unitMin >= 1 && t.unitMin <= 600)) return notify(L('Minutes in one unit: 1 to 600.', 'دقائق الوحدة: من ١ إلى ٦٠٠.', 'Minutes par unité : 1 à 600.')); }
  let cfg = null;
  if (isAdmin()) {
    const emails = val('hsHrE').split(/[,;\s]+/).map(x => x.trim().toLowerCase()).filter(Boolean);
    if (emails.length > 3 || emails.some(x => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x) || x.length > 100)) return notify(L('Up to 3 valid email addresses.', 'حتى ٣ عناوين بريد صحيحة.', 'Jusqu’à 3 adresses valides.'));
    cfg = { on: document.getElementById('hsOn').checked, email: document.getElementById('hsEmail').checked, currency: val('hsCur'), tz: val('hsTz').slice(0, 60), weekStart: Number(val('hsWk')) || 0, hr: [...document.querySelectorAll('.hsHr:checked')].map(x => x.value).slice(0, 10), hrEmails: emails };
  }
  const old = new Set((S_hrTypes || []).map(t => t.id)), keep = new Set(hrDraft.map(t => t.id)), stamp = { updatedBy: uid(), updatedAt: F.serverTimestamp() };
  const ok = await guard(async () => {
    for (const [i, t] of hrDraft.entries()) await F.setDoc(sdoc('workTypes', t.id), { name: t.name, unit: t.unit, unitMin: t.unit === 'minutes' ? Math.round(t.unitMin) : 60, round: t.unit === 'session' ? 'exact' : t.round, auto: !!t.auto, order: i, ...stamp });
    for (const id of old) if (!keep.has(id)) await F.deleteDoc(sdoc('workTypes', id));
    await F.setDoc(sdoc('staffPay', '_school'), { name: '', rates, eff: {}, ...stamp });
    if (cfg) await F.updateDoc(F.doc(fb.fs, 'schools', sid()), { hours: cfg });
  });
  if (ok) { logAct('pay rates', 'work types and school rates saved'); hrSetup = false; hrDraft = null; hrSynced = ''; notify(tr('saved')); render(); }
}

Object.assign(window, { setRoomFilter, toggleArrange, cycleDoor, nudgeRoom, kindColour, colourPicked, toggleCwArrange, nudgeCw, demoSwitch, demoReset, demoLeave, openPreview, setHrPeriod, setHrCustom, openHrPerson, savePersonRates, editHours, saveHours, skipClass, resetClass, deleteHours, approveHours, approveAllHours, exportHours, openHrSetup, readDraft, addTypeRow, delTypeRow, noAutoType, closeHrSetup, saveHrSetup,
  openClass, closeClass, newClass, openNewClass, clsTick, clsClear, moveTicked, addStudents, asFilter, moveChosen, inviteToClass, inviteTeachers, saveTeacherInvites, newSubject, saveSubject, editStaff, saveStaff, giveAllSubjects, addSub, saveSub, endSub,
  setAddr, ssoSignIn, setDigest, addPost, markAnswer, deletePost, recStart, recStop, wordTap, openWordMarking, saveWordMarks, _recTest: b => { recState = { blob: b, url: '', on: false, aid: openAssign }; }, followUpMsg, copyCourse, printCertificate, deletePerson, giveConsent, withdrawConsent, loadConsentList, paperConsent, exportConsents, loadLog, closeSchool, startQuiz, retryQuiz, qbPair, qbItem, openBank, useBank,
  closeAlert, editMaterial, saveMaterial, openImport, readImport, runImport, importSheetQuiz, openAI, fillFromAI,
  addRec, saveRec, deleteRec, watchRec, enterRoom, leaveRoom, editRoom, openShelf, calShift, calToday, calPick, linkCalendar, calLinkUrl, uploadInto, openDbFile, knock, sendKnock, answerKnock, joinAccepted, leaveNote, cancelKnock, doorNotes, saveRoom, deleteRoom,
  openParticipation, partSet, partCam, saveParticipation, setRoll, showRoll, saveCalendar, rcPick,
  joinLive, setTtWeek, scheduleClass, setTtRepeat, setTtMode, makeRoom, saveClass, deleteClass, whoJoined, markJoinedPresent, enableReminders, openReportCards, setRcTerm, saveRcComment, editRecord, saveRecord, exportRecords,
  closeModal, runAsk, go, setGrade, setClass, cycleLang, refreshNow, cancelEdit, setTab, saveChecks, startEdit, setSearch, saveIssue, deleteIssue,
  saveMeeting, deleteMeeting, setApproved, editMember, saveMember, exportIssues, exportAll, saveName, accountReset, setTheme, saveSchool, saveGrading, weightSum, copyText,
  doSignIn, doSignUp, doReset, setUseUsername, changePass, resendVerify, checkVerified, doSignOut, completeProfile, findSchool, setKind, clearSchool, render,
  markDirty: () => { checkDirty = true; },
  setSignupRole, setInst, applyStarter, setCodeBox, setJoinCountry, pickDir, setRegCountry, schoolSearchInput, pickExternal, citySearchInput, pickCity, askFromJoin, joinListed, pickCode, setAskWho, shareReq, cancelReq, toggleListed, doneRequest, toggleAccredit, reviewSchool, editCourse, saveCourse, openCourseView, setCourseTab, showLesson, editLesson, saveLesson, deleteLesson, showAssign, editAssign, saveAssign, deleteAssign,
  submitWork, markOne, exToggle, excuseOne, markAllQuiz, openWork, qbAdd, qbOpt, useIdea, pickIdea, presentLesson, downloadLessonPptx, showWholeYear, critTick, rubricScore, openReport, setGbView, approveAllWaiting, importRoster, saveRoster, openFile, downloadIcs, newMessage, sendMessage, openChatWith, val, classLink, useE2Import, dropE2Import, setGb, exportGradebook, setAtt, saveAttendance, editNews, saveNews, deleteNews, linkChild, setAuthMode: m => { authMode = m; flash = ''; render(); }
});

A11Y.setup({ lang: () => lang, closeModal: () => closeModal(), closeAlert: () => closeAlert() });
DND.initDnd(a => L(a[0], a[1], a[2]));
DND.onDrop('me', (id, target) => dropMeIn(target));
DND.onSort('rooms', (ids, moved) => placeRooms(ids, moved));
DND.onFiles('shelf', (files, id, el, url) => dropOnShelf(files, id, el, url));
DND.onDrop('student', (id, target) => dropStudent(id, target));
DND.onDrop('teacher', (id, target) => dropTeacher(id, target));
DND.onSortPrefix('cw', ids => placeLessons(ids));
DND.setAfterDrop(() => { if (pendingRender && !shouldDefer()) render(); });
render();
if (configured) {
  fb = F.init(CFG.firebase);
  F.onAuthStateChanged(fb.auth, user => {
    unsubsOwner.splice(0).forEach(u => { try { u(); } catch (e) {} }); unsubsOwner.dir = false; mySchoolDir = undefined;
    authUser = user;
    if (!user) { stopAll(); applyTheme('roots'); authState = 'signedOut'; return render(); }
    if (!user.emailVerified && !isUserAcct(user.email)) { stopAll(); authState = 'unverified'; return render(); }
    startProfile();
  });
  if (joinCode) setTimeout(() => { if (authState === 'signedOut' && document.getElementById('aCode')) findSchool(); }, 600);
}
