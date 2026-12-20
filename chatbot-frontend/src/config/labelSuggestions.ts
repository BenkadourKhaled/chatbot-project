import type { LabelSuggestion } from './schema';

/* ============================================================
   Suggested question labels (quick-entry shortcuts)
   Curated, bilingual (FR/AR) common guichet questions.
   Agents click a tag to fill the label instantly.
   Fully editable: import/export via Admin → Import / Export.
   ============================================================ */

export const defaultLabelSuggestions: LabelSuggestion[] = [
  // Carte Chifa
  { id: 'ls-chifa-1', category: 'carte-chifa', active: true, labelFr: 'Comment obtenir une carte Chifa ?', labelAr: 'كيف أحصل على بطاقة الشفاء؟' },
  { id: 'ls-chifa-2', category: 'carte-chifa', active: true, labelFr: 'Perte ou vol de la carte Chifa', labelAr: 'فقدان أو سرقة بطاقة الشفاء' },
  { id: 'ls-chifa-3', category: 'carte-chifa', active: true, labelFr: 'Renouvellement de la carte Chifa', labelAr: 'تجديد بطاقة الشفاء' },
  { id: 'ls-chifa-4', category: 'carte-chifa', active: true, labelFr: 'Erreur sur les informations de la carte Chifa', labelAr: 'خطأ في معلومات بطاقة الشفاء' },

  // Affiliation
  { id: 'ls-aff-1', category: 'affiliation', active: true, labelFr: 'Comment s\'affilier ?', labelAr: 'كيف تنتسب ؟' },
  { id: 'ls-aff-2', category: 'affiliation', active: true, labelFr: 'Attestation d\'affiliation', labelAr: 'شهادة الانتساب' },
  { id: 'ls-aff-3', category: 'affiliation', active: true, labelFr: 'Changement d\'employeur', labelAr: 'تغيير رب العمل' },
  { id: 'ls-aff-4', category: 'affiliation', active: true, labelFr: 'Cessation d\'activité', labelAr: 'توقيف النشاط' },

  // Remboursements
  { id: 'ls-remb-1', category: 'remboursement', active: true, labelFr: 'Documents requis pour un remboursement', labelAr: 'الوثائق المطلوبة للتعويض' },
  { id: 'ls-remb-2', category: 'remboursement', active: true, labelFr: 'Délai de remboursement des soins', labelAr: 'مدة تعويض العلاج' },
  { id: 'ls-remb-3', category: 'remboursement', active: true, labelFr: 'Remboursement des médicaments', labelAr: 'تعويض الأدوية' },
  { id: 'ls-remb-4', category: 'remboursement', active: true, labelFr: 'Suivi d\'un dossier de remboursement', labelAr: 'متابعة ملف التعويض' },

  // Maternité
  { id: 'ls-mat-1', category: 'maternite', active: true, labelFr: 'Congé de maternité : durée et conditions', labelAr: 'عطلة الأمومة: المدة والشروط' },
  { id: 'ls-mat-2', category: 'maternite', active: true, labelFr: 'Indemnité de maternité', labelAr: 'تعويض الأمومة' },
  { id: 'ls-mat-3', category: 'maternite', active: true, labelFr: 'Documents pour la maternité', labelAr: 'وثائق الأمومة' },

  // Indemnités journalières
  { id: 'ls-ij-1', category: 'indemnites', active: true, labelFr: 'Conditions des indemnités journalières', labelAr: 'شروط التعويضات اليومية' },
  { id: 'ls-ij-2', category: 'indemnites', active: true, labelFr: 'Congé de maladie : démarches', labelAr: 'عطلة المرض: الإجراءات' },
  { id: 'ls-ij-3', category: 'indemnites', active: true, labelFr: 'Montant des indemnités journalières', labelAr: 'مبلغ التعويضات اليومية' },

  // AT/MP
  { id: 'ls-atmp-1', category: 'at-mp', active: true, labelFr: 'Déclaration d\'un accident de travail', labelAr: 'التصريح بحادث عمل' },
  { id: 'ls-atmp-2', category: 'at-mp', active: true, labelFr: 'Prise en charge d\'un AT/MP', labelAr: 'التكفل بحادث عمل أو مرض مهني' },
  { id: 'ls-atmp-3', category: 'at-mp', active: true, labelFr: 'Délais de déclaration d\'un AT', labelAr: 'آجال التصريح بحادث العمل' },

  // Employeurs
  { id: 'ls-emp-1', category: 'employeurs', active: true, labelFr: 'Inscription d\'un employeur', labelAr: 'تسجيل رب العمل' },
  { id: 'ls-emp-2', category: 'employeurs', active: true, labelFr: 'Déclaration des salaires (DAS)', labelAr: 'التصريح بالأجور' },
  { id: 'ls-emp-3', category: 'employeurs', active: true, labelFr: 'Attestation de mise à jour employeur', labelAr: 'شهادة تحديث رب العمل' },

  // Services en ligne
  { id: 'ls-ligne-1', category: 'services-en-ligne', active: true, labelFr: 'Comment créer un compte télédéclaration ?', labelAr: 'كيف أنشئ حساب التصريح عن بعد？' },
  { id: 'ls-ligne-2', category: 'services-en-ligne', active: true, labelFr: 'Mot de passe oublié (télédéclaration)', labelAr: 'نسيت كلمة مرور التصريح عن بعد' },
  { id: 'ls-ligne-3', category: 'services-en-ligne', active: true, labelFr: 'Obtenir une attestation en ligne', labelAr: 'الحصول على شهادة عبر الإنترنت' },

  // Réclamations
  { id: 'ls-rec-1', category: 'reclamations', active: true, labelFr: 'Comment déposer une réclamation ?', labelAr: 'كيف أودع تظلماً؟' },
  { id: 'ls-rec-2', category: 'reclamations', active: true, labelFr: 'Recours contre un refus', labelAr: 'الطعن في قرار رفض' },
  { id: 'ls-rec-3', category: 'reclamations', active: true, labelFr: 'Suivi d\'une réclamation', labelAr: 'متابعة تظلم' },

  // Informations générales
  { id: 'ls-info-1', category: 'infos-generales', active: true, labelFr: 'Horaires d\'ouverture de l\'agence', labelAr: 'أوقات عمل الوكالة' },
  { id: 'ls-info-2', category: 'infos-generales', active: true, labelFr: 'Coordonnées et contact', labelAr: 'معلومات الاتصال' },
  { id: 'ls-info-3', category: 'infos-generales', active: true, labelFr: 'Documents à fournir au guichet', labelAr: 'الوثائق المطلوبة في المكتب' },
];