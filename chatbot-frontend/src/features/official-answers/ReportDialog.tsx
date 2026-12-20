import { useState, useEffect } from 'react';
import { useI18n } from '@/config/I18nProvider';
import { useConfig } from '@/config/ConfigProvider';
import { useAuth } from '@/config/AuthProvider';
import { Dialog } from '@/design/Dialog';
import { Button } from '@/design/Button';
import { Select, Textarea } from '@/design/Input';
import { toastSuccess } from '@/design/Toast';
import { createReport } from '@/lib/api/reports';
import { checkDlp } from '@/lib/dlp';
import type { QaPublished } from '@/lib/qa';

interface ReportDialogProps {
  open: boolean;
  qa: QaPublished | null;
  onClose: () => void;
}

/**
 * Short report form (spec 3.3). Only a reason + optional comment are
 * collected. DLP rules are applied to the comment; blocked or warned
 * content must be removed before submission. No personal data is stored.
 */
export function ReportDialog({ open, qa, onClose }: ReportDialogProps) {
  const { t, lang } = useI18n();
  const { config } = useConfig();
  const { user } = useAuth();
  const reasons = config.publishedAnswers.reportReasons;
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setReason(reasons[0]?.id ?? '');
      setComment('');
      setError('');
    }
  }, [open, reasons]);

  if (!qa) return null;

  const handleSubmit = async () => {
    if (!reason) {
      setError(t('report.reason-required'));
      return;
    }
    const dlp = checkDlp(comment, config.dlpRules);
    if (dlp.blocked.length > 0 || dlp.warnings.length > 0) {
      setError(t('report.dlp'));
      return;
    }
    try {
      await createReport({
        qa_id: qa.id,
        reason,
        comment: comment.trim(),
        // Only an opaque reference is kept — never a person's name.
        reporter_ref: user?.id ?? 'anon',
      });
    } catch {
      setError(t('toast.error'));
      return;
    }
    toastSuccess(t('report.done'));
    onClose();
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('report.title')} size="sm">
      <div className="space-y-4">
        <Select
          label={t('report.reason')}
          required
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            setError('');
          }}
          options={reasons.map((r) => ({ value: r.id, label: lang === 'fr' ? r.labelFr : r.labelAr }))}
        />
        <Textarea
          label={t('report.comment')}
          placeholder={t('report.comment-placeholder')}
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setError('');
          }}
          rows={3}
        />
        {error && <p className="text-xs text-error-600">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={handleSubmit}>
            {t('report.submit')}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
