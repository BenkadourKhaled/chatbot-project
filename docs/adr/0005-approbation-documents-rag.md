# ADR-0005 — Approbation humaine des PDF avant exposition au RAG

- **Statut** : Acceptée
- **Date** : 2026-12-27
- **Portée** : `KbDocumentController`, ingestion documentaire (`kb_documents`, `kb_chunks`), onglet « Documents PDF »

## Contexte

Les documents importés (procédures internes, notes de service, scans) ne sont pas tous destinés aux usagers ni validés. Un PDF brouillon, obsolète ou mal océrisé ne doit jamais servir de source à une réponse officielle.

## Décision

1. **Workflow d'ingestion en étapes** : import PDF (20 Mo max) → extraction PDFBox, avec repli OCR Tesseract (`fra+ara`) sur les pages peu textuelles → découpage en segments (700 caractères, chevauchement 120, 2000 segments max) → génération des embeddings (`bge-m3`) → statut d'ingestion (`PENDING`, `EXTRACTING`, `OCR`, `CHUNKING`, `EMBEDDING`, `DONE`, `FAILED`).
2. **Porte d'approbation.** Un document n'alimente le RAG que si `approved = true`. L'approbation est une action explicite d'un administrateur dans la console.
3. **Idempotence par SHA-256** : un fichier déjà importé (même empreinte) n'est pas réindexé une seconde fois.
4. **API réservée aux administrateurs** : `/api/v1/admin/kb/documents` est protégé par `@PreAuthorize("hasRole('ADMIN')")` ; les octets du fichier et l'identité de l'importateur ne circulent pas dans les réponses (métadonnées et compteurs uniquement).
5. **Suppression = retrait immédiat** : la suppression efface la ligne et le fichier stocké, les segments étant supprimés en cascade.

## Conséquences

- **Positives** : aucune donnée non validée ne peut être citée ; traçabilité de l'état d'ingestion ; coût de calcul maîtrisé par l'idempotence ; documents hors texte signalés (`EMPTY_TEXT`, `PARTIAL`).
- **Coûts / vigilance** : l'approbation est un prérequis à la démonstration complète du RAG documentaire ; la qualité de l'OCR conditionne le rappel ; le stockage fichier (`KB_STORAGE_DIR`, volume Docker `kbdata`) doit être sauvegardé avec la base.

## Alternatives écartées

- **Indexation automatique dès l'import** : trop risquée, un PDF non relu deviendrait source officielle.
- **Approbation au niveau de chaque segment** : charge de travail excessive pour les administrateurs ; l'approbation par document suffit.
- **Stockage des PDF en base (BYTEA)** : alourdit les sauvegardes et les requêtes ; le stockage fichier + métadonnées en base est plus adapté.
