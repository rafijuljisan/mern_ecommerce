import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Search, SearchX, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import CarrybeeStores from '@/components/settings/CarrybeeStores';
import CheckoutMatrix from '@/components/settings/CheckoutMatrix';
import FieldRenderer from '@/components/settings/FieldRenderer';
import HeroSlidesManager from '@/components/settings/HeroSlidesManager';
import { AnnouncementPreview, OrderNumberPreview, SerpPreview } from '@/components/settings/Previews';
import SaveBar from '@/components/settings/SaveBar';
import SectionNav from '@/components/settings/SectionNav';
import { SettingsGroup } from '@/components/settings/SettingsPrimitives';
import ThemePicker from '@/components/settings/ThemePicker';
import Alert from '@/components/ui/Alert';
import { KEY_SECTION, SECTIONS, filterSections } from '@/config/settingsSchema';
import { useSettingsEditor } from '@/hooks/useSettingsEditor';
import { applyTheme } from '@/lib/theme';

function PreviewBlock({ name, draft }) {
  let content = null;

  if (name === 'serp') {
    content = (
      <SerpPreview
        storeName={draft.store_name}
        slogan={draft.store_slogan}
        description={draft.seo_home_description || draft.seo_default_description}
      />
    );
  } else if (name === 'announcement') {
    content = <AnnouncementPreview text={draft.scroller_text} enabled={draft.scroller_enabled} />;
  } else if (name === 'orderNumber') {
    content = <OrderNumberPreview prefix={draft.order_prefix} />;
  }

  return (
    <div className="bg-slate-50/70 px-5 py-4">
      <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Preview</p>
      {content}
    </div>
  );
}

function GroupFields({ group, draft, errors, readOnly, setValue, setMany }) {
  return (
    <SettingsGroup title={group.title} description={group.description}>
      {group.custom === 'theme' && (
        <ThemePicker value={draft.store_theme} disabled={readOnly} onChange={(id) => setValue('store_theme', id)} />
      )}

      {group.custom === 'checkoutMatrix' && <CheckoutMatrix draft={draft} setMany={setMany} disabled={readOnly} />}

      {group.custom === 'carrybeeStores' && (
        <CarrybeeStores
          value={draft.carrybee_stores}
          error={errors.carrybee_stores}
          disabled={readOnly}
          onChange={(next) => setValue('carrybee_stores', next)}
        />
      )}

      {!group.custom &&
        group.fields.map((field) => (
          <FieldRenderer
            key={field.key}
            field={field}
            value={draft[field.key]}
            error={errors[field.key]}
            disabled={readOnly || Boolean(field.dependsOn && !draft[field.dependsOn])}
            onChange={setValue}
            onChangeMany={setMany}
          />
        ))}

      {group.preview && <PreviewBlock name={group.preview} draft={draft} />}
    </SettingsGroup>
  );
}

/**
 * One group card. The settings form locks its fields while saving or when the user cannot edit settings.
 * The slides manager sits outside that lock: it saves through the banners API with the banners.* permissions.
 */
function GroupView({ locked, ...props }) {
  if (props.group.custom === 'slides') {
    return (
      <SettingsGroup title={props.group.title} description={props.group.description}>
        <HeroSlidesManager />
      </SettingsGroup>
    );
  }

  return (
    <fieldset disabled={locked} className="min-w-0">
      <GroupFields {...props} />
    </fieldset>
  );
}

export default function SettingsEditor({ initial, readOnly }) {
  const { draft, baseline, dirtyKeys, errors, saving, setValue, setMany, discard, save } = useSettingsEditor(initial);

  // /settings?section=hero opens that section (the old /banners links and the dashboard shortcut use it).
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('section');
  const [activeId, setActiveId] = useState(SECTIONS.some((section) => section.id === requested) ? requested : SECTIONS[0].id);
  const [query, setQuery] = useState('');

  const searching = query.trim().length > 0;
  const isDirty = dirtyKeys.length > 0;

  const visibleSections = useMemo(
    () => (searching ? filterSections(query) : SECTIONS.filter((section) => section.id === activeId)),
    [searching, query, activeId]
  );

  const dirtyBySection = useMemo(() => {
    const counts = {};
    for (const key of dirtyKeys) {
      const id = KEY_SECTION[key];
      if (id) counts[id] = (counts[id] ?? 0) + 1;
    }
    return counts;
  }, [dirtyKeys]);

  const errorSections = useMemo(
    () => new Set(Object.keys(errors).map((key) => KEY_SECTION[key]).filter(Boolean)),
    [errors]
  );

  const handleSave = useCallback(async () => {
    const result = await save();

    // Jump to the first section that has a problem.
    if (!result.ok && result.invalidKeys.length > 0) {
      const target = KEY_SECTION[result.invalidKeys[0]];
      if (target) {
        setQuery('');
        setActiveId(target);
      }
    }
  }, [save]);

  // Ctrl/Cmd + S saves.
  const saveRef = useRef(handleSave);
  useEffect(() => {
    saveRef.current = handleSave;
  });

  useEffect(() => {
    if (readOnly) return undefined;

    const onKeyDown = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault();
        saveRef.current();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [readOnly]);

  // Warn before closing the tab with unsaved changes.
  useEffect(() => {
    if (!isDirty) return undefined;

    const onBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [isDirty]);

  // Live theme preview; the saved theme is restored when leaving the page.
  const savedThemeRef = useRef(baseline.store_theme);
  useEffect(() => {
    savedThemeRef.current = baseline.store_theme;
  }, [baseline.store_theme]);

  useEffect(() => {
    applyTheme(draft.store_theme);
  }, [draft.store_theme]);

  useEffect(() => () => applyTheme(savedThemeRef.current), []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Settings</h1>
          <p className="mt-1 text-sm text-slate-500">Control how your store looks, sells and connects to other services.</p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search settings…"
            aria-label="Search settings"
            className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-4 focus:ring-primary-500/15"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 transition hover:text-slate-700"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </div>

      {readOnly && <Alert variant="info">You have view-only access to settings. Ask a super admin if you need to change them.</Alert>}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <SectionNav
          sections={SECTIONS}
          activeId={activeId}
          searching={searching}
          dirtyBySection={dirtyBySection}
          errorSections={errorSections}
          onSelect={(id) => {
            setQuery('');
            setActiveId(id);
            setSearchParams({ section: id }, { replace: true });
          }}
        />

        <div className="min-w-0 flex-1 space-y-8">
          {searching && visibleSections.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <SearchX className="mx-auto size-8 text-slate-300" aria-hidden="true" />
              <p className="mt-3 text-sm font-semibold text-slate-700">No settings match “{query.trim()}”</p>
              <p className="mt-1 text-xs text-slate-500">Try a different word, such as “pixel”, “shipping” or “logo”.</p>
            </div>
          )}

          {visibleSections.map((section) => {
            const Icon = section.icon;

            return (
              <section key={section.id} aria-labelledby={`section-${section.id}`} className="space-y-4">
                <div className="flex items-start gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                    <Icon className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h2 id={`section-${section.id}`} className="text-lg font-bold text-slate-900">
                      {section.label}
                    </h2>
                    <p className="text-sm text-slate-500">{section.description}</p>
                  </div>
                </div>

                {section.groups.map((group) => (
                  <GroupView
                    key={group.id}
                    group={group}
                    draft={draft}
                    errors={errors}
                    readOnly={readOnly}
                    locked={saving || readOnly}
                    setValue={setValue}
                    setMany={setMany}
                  />
                ))}
              </section>
            );
          })}
        </div>
      </div>

      {!readOnly && isDirty && <SaveBar count={dirtyKeys.length} saving={saving} onDiscard={discard} onSave={handleSave} />}
    </div>
  );
}