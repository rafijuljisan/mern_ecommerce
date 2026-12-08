import ImageUpload from '@/components/settings/ImageUpload';
import { SettingRow } from '@/components/settings/SettingsPrimitives';
import { Input, RangeInput, Select, SecretInput, Switch, Textarea } from '@/components/settings/controls';

/** Renders one schema field with the right control. */
export default function FieldRenderer({ field, value, error, disabled, onChange, onChangeMany }) {
  const id = `setting-${field.key}`;
  const common = { id, error, disabled };
  const handle = (event) => onChange(field.key, event.target.value);

  let control;

  switch (field.type) {
    case 'switch':
      control = (
        <Switch id={id} label={field.label} checked={Boolean(value)} disabled={disabled} onChange={(next) => onChange(field.key, next)} />
      );
      break;

    case 'textarea':
      control = (
        <Textarea {...common} rows={field.rows} maxLength={field.maxLength} placeholder={field.placeholder} value={value} onChange={handle} />
      );
      break;

    case 'select':
      control = <Select {...common} options={field.options ?? []} value={value} onChange={handle} />;
      break;

    case 'secret':
      control = <SecretInput {...common} placeholder={field.placeholder} value={value} onChange={handle} />;
      break;

    case 'range':
      control = (
        <RangeInput id={id} min={field.min} max={field.max} unit={field.unit} disabled={disabled} value={value} onChange={handle} />
      );
      break;

    case 'image':
      control = (
        <ImageUpload
          id={id}
          value={value}
          maxMB={field.maxMB}
          tile={field.tile}
          disabled={disabled}
          onChange={(ref, urls) =>
            onChangeMany({
              [field.key]: ref,
              ...(field.urlKey ? { [field.urlKey]: ref ? urls?.large ?? '' : '' } : {}),
            })
          }
        />
      );
      break;

    default:
      control = (
        <Input
          {...common}
          type={field.type === 'number' ? 'number' : field.type}
          inputMode={field.type === 'number' ? 'decimal' : undefined}
          min={field.min}
          step={field.step ?? (field.integer ? 1 : 'any')}
          icon={field.icon}
          prefix={field.prefix}
          placeholder={field.placeholder}
          value={value}
          onChange={handle}
        />
      );
  }

  const warning = field.warning && String(value ?? '').trim() ? field.warning : null;

  return (
    <SettingRow
      label={field.label}
      description={field.description}
      htmlFor={id}
      error={error}
      warning={warning}
      align={field.type === 'switch' ? 'end' : 'start'}
      disabled={disabled}
    >
      {control}
    </SettingRow>
  );
}