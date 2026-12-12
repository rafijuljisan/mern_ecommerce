import { useEffect, useId, useRef, useState } from 'react';
import { FAQ_LIBRARY_KEY, createFaq, updateFaq } from '@/api/faqLibrary';
import Alert from '@/components/ui/Alert';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import { Field, TextArea, TextInput } from '@/components/ui/fields';
import { useRecordForm } from '@/hooks/useRecordForm';

const QUESTION_MAX = 255;
const ANSWER_MAX = 5000;

function validate(form) {
  const errors = {};
  if (!form.question.trim()) errors.question = 'Write the question';
  else if (form.question.trim().length > QUESTION_MAX) errors.question = `Keep the question under ${QUESTION_MAX} characters`;
  if (!form.answer.trim()) errors.answer = 'Write the answer';
  else if (form.answer.trim().length > ANSWER_MAX) errors.answer = `Keep the answer under ${ANSWER_MAX} characters`;
  return errors;
}

/** Create / edit a library FAQ. Mount it only while open (use a `key`): the form starts from props. */
export default function FaqFormModal({ faq, onClose }) {
  const isEdit = Boolean(faq);
  const formId = useId();
  const questionRef = useRef(null);
  const [form, setForm] = useState(() => ({ question: faq?.question ?? '', answer: faq?.answer ?? '' }));

  const { errors, setErrors, clearError, saving, submit, close } = useRecordForm({
    queryKey: FAQ_LIBRARY_KEY,
    noun: 'FAQ',
    isEdit,
    onClose,
    save: (payload) => (isEdit ? updateFaq(faq.id, payload) : createFaq(payload)),
  });

  useEffect(() => {
    questionRef.current?.focus();
  }, []);

  const set = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    clearError(key);
  };

  const onSubmit = (event) => {
    event.preventDefault();

    const found = validate(form);
    setErrors(found);
    if (Object.keys(found).length) {
      document.getElementById(formId)?.querySelector('[aria-invalid="true"]')?.focus();
      return;
    }

    submit({ question: form.question.trim(), answer: form.answer.trim() });
  };

  return (
    <Modal
      open
      onClose={close}
      title={isEdit ? 'Edit FAQ' : 'Add FAQ'}
      description="Reusable questions you can add to any product."
      footer={
        <>
          <Button variant="ghost" size="sm" onClick={close} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form={formId} size="sm" loading={saving}>
            {isEdit ? 'Save changes' : 'Add to library'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={onSubmit} noValidate className="space-y-4">
        {isEdit && faq.usageCount > 0 && (
          <Alert variant="info">
            Used in {faq.usageCount} product FAQ{faq.usageCount === 1 ? '' : 's'}. Products keep their own copy, so editing here does not change them.
          </Alert>
        )}

        <Field label="Question" required name="question" htmlFor={`${formId}-question`} error={errors.question}>
          <TextInput
            ref={questionRef}
            id={`${formId}-question`}
            value={form.question}
            maxLength={QUESTION_MAX}
            error={errors.question}
            placeholder="e.g. How long does delivery take?"
            onChange={(event) => set('question', event.target.value)}
          />
        </Field>

        <Field label="Answer" required name="answer" htmlFor={`${formId}-answer`} error={errors.answer}>
          <TextArea
            id={`${formId}-answer`}
            rows={6}
            value={form.answer}
            maxLength={ANSWER_MAX}
            showCount
            error={errors.answer}
            onChange={(event) => set('answer', event.target.value)}
          />
        </Field>
      </form>
    </Modal>
  );
}
