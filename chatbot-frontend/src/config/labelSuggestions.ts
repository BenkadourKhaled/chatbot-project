import type { LabelSuggestion } from './schema';

/* ============================================================
   Suggested question labels (quick-entry shortcuts)
   Curated, bilingual (FR/AR) common customer-service questions.
   Agents click a tag to fill the label instantly.
   Fully editable: import/export via Admin → Import / Export.
   ============================================================ */

export const defaultLabelSuggestions: LabelSuggestion[] = [
  // Comptes & accès
  { id: 'ls-compte-1', category: 'comptes', active: true, labelFr: 'Comment créer un compte client ?', labelAr: 'كيف أنشئ حساب عميل؟' },
  { id: 'ls-compte-2', category: 'comptes', active: true, labelFr: 'Réinitialiser mon mot de passe', labelAr: 'إعادة تعيين كلمة المرور' },
  { id: 'ls-compte-3', category: 'comptes', active: true, labelFr: 'Modifier mes informations personnelles', labelAr: 'تعديل معلوماتي الشخصية' },
  { id: 'ls-compte-4', category: 'comptes', active: true, labelFr: 'Activer ou désactiver mon compte', labelAr: 'تفعيل الحساب أو تعطيله' },

  // Facturation
  { id: 'ls-fact-1', category: 'facturation', active: true, labelFr: 'Comprendre ma facture', labelAr: 'فهم الفاتورة' },
  { id: 'ls-fact-2', category: 'facturation', active: true, labelFr: 'Contester une facture', labelAr: 'الاعتراض على فاتورة' },
  { id: 'ls-fact-3', category: 'facturation', active: true, labelFr: 'Obtenir un duplicata de facture', labelAr: 'الحصول على نسخة من الفاتورة' },
  { id: 'ls-fact-4', category: 'facturation', active: true, labelFr: 'Modifier mes coordonnées de facturation', labelAr: 'تعديل بيانات الفوترة' },

  // Paiements
  { id: 'ls-pay-1', category: 'paiements', active: true, labelFr: 'Quels moyens de paiement sont acceptés ?', labelAr: 'ما هي وسائل الدفع المقبولة؟' },
  { id: 'ls-pay-2', category: 'paiements', active: true, labelFr: 'Délai de validation d\'un paiement', labelAr: 'مدة تأكيد الدفع' },
  { id: 'ls-pay-3', category: 'paiements', active: true, labelFr: 'Paiement rejeté : que faire ?', labelAr: 'تم رفض الدفع: ماذا أفعل؟' },
  { id: 'ls-pay-4', category: 'paiements', active: true, labelFr: 'Obtenir une attestation de paiement', labelAr: 'الحصول على شهادة دفع' },

  // Commandes
  { id: 'ls-cmd-1', category: 'commandes', active: true, labelFr: 'Comment passer une commande ?', labelAr: 'كيف أقوم بطلب؟' },
  { id: 'ls-cmd-2', category: 'commandes', active: true, labelFr: 'Suivre l\'état de ma commande', labelAr: 'متابعة حالة الطلب' },
  { id: 'ls-cmd-3', category: 'commandes', active: true, labelFr: 'Annuler ou modifier une commande', labelAr: 'إلغاء طلب أو تعديله' },
  { id: 'ls-cmd-4', category: 'commandes', active: true, labelFr: 'Retourner un article', labelAr: 'إرجاع منتج' },

  // Contrats & abonnements
  { id: 'ls-contrat-1', category: 'contrats', active: true, labelFr: 'Souscrire ou renouveler un contrat', labelAr: 'الاشتراك في عقد أو تجديده' },
  { id: 'ls-contrat-2', category: 'contrats', active: true, labelFr: 'Résilier mon contrat', labelAr: 'إنهاء العقد' },
  { id: 'ls-contrat-3', category: 'contrats', active: true, labelFr: 'Comprendre les conditions du contrat', labelAr: 'فهم شروط العقد' },
  { id: 'ls-contrat-4', category: 'contrats', active: true, labelFr: 'Modifier mon abonnement', labelAr: 'تعديل الاشتراك' },

  // Support technique
  { id: 'ls-support-1', category: 'support', active: true, labelFr: 'Signaler un incident technique', labelAr: 'الإبلاغ عن عطل تقني' },
  { id: 'ls-support-2', category: 'support', active: true, labelFr: 'Contacter le support', labelAr: 'التواصل مع الدعم الفني' },
  { id: 'ls-support-3', category: 'support', active: true, labelFr: 'Délai de résolution d\'un incident', labelAr: 'مدة معالجة العطل' },
  { id: 'ls-support-4', category: 'support', active: true, labelFr: 'Problème d\'accès au service en ligne', labelAr: 'مشكلة في الوصول إلى الخدمة عبر الإنترنت' },

  // Services en ligne
  { id: 'ls-ligne-1', category: 'services-en-ligne', active: true, labelFr: 'Comment créer un compte en ligne ?', labelAr: 'كيف أنشئ حساباً عبر الإنترنت؟' },
  { id: 'ls-ligne-2', category: 'services-en-ligne', active: true, labelFr: 'Mot de passe oublié (espace client)', labelAr: 'نسيت كلمة المرور (فضاء العميل)' },
  { id: 'ls-ligne-3', category: 'services-en-ligne', active: true, labelFr: 'Obtenir une attestation en ligne', labelAr: 'الحصول على شهادة عبر الإنترنت' },

  // Rendez-vous
  { id: 'ls-rdv-1', category: 'rendez-vous', active: true, labelFr: 'Comment prendre un rendez-vous ?', labelAr: 'كيف أحدد موعداً؟' },
  { id: 'ls-rdv-2', category: 'rendez-vous', active: true, labelFr: 'Modifier ou annuler un rendez-vous', labelAr: 'تعديل موعد أو إلغاؤه' },
  { id: 'ls-rdv-3', category: 'rendez-vous', active: true, labelFr: 'Documents à apporter au rendez-vous', labelAr: 'الوثائق المطلوبة في الموعد' },

  // Réclamations
  { id: 'ls-rec-1', category: 'reclamations', active: true, labelFr: 'Comment déposer une réclamation ?', labelAr: 'كيف أودع شكوى؟' },
  { id: 'ls-rec-2', category: 'reclamations', active: true, labelFr: 'Contester une décision', labelAr: 'الاعتراض على قرار' },
  { id: 'ls-rec-3', category: 'reclamations', active: true, labelFr: 'Suivi d\'une réclamation', labelAr: 'متابعة شكوى' },

  // Informations générales
  { id: 'ls-info-1', category: 'infos-generales', active: true, labelFr: 'Horaires d\'ouverture de l\'agence', labelAr: 'أوقات عمل الوكالة' },
  { id: 'ls-info-2', category: 'infos-generales', active: true, labelFr: 'Coordonnées et contact', labelAr: 'معلومات الاتصال' },
  { id: 'ls-info-3', category: 'infos-generales', active: true, labelFr: 'Documents à fournir à l\'accueil', labelAr: 'الوثائق المطلوبة لدى الاستقبال' },
];
