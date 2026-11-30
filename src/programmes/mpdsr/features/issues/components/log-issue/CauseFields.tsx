import { ComboBox, InlineLoading, InlineNotification } from '@carbon/react';

interface CauseFieldsProps {
  isDeath: boolean;
  causeOfDeath: string;
  causeOptions: string[];
  onCauseOfDeathChange: (value: string) => void;
  // The ICD-11 list comes from the backend: still loading, or it could not be reached.
  loading?: boolean;
  loadFailed?: boolean;
}

function CauseFields({
  isDeath,
  causeOfDeath,
  causeOptions,
  onCauseOfDeathChange,
  loading = false,
  loadFailed = false,
}: CauseFieldsProps) {
  if (!isDeath) {
    return null;
  }

  return (
    <div className="form-block">
      {loading && <InlineLoading description="Loading causes of death..." />}
      {loadFailed && (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title="Couldn't load the causes of death"
          subtitle="Check that the backend is running, then reload the page."
        />
      )}
      <ComboBox
        id="causeOfDeath"
        titleText="Cause of death (ICD-11)"
        placeholder="Type a code or a word, e.g. haem"
        items={causeOptions}
        selectedItem={causeOfDeath || null}
        shouldFilterItem={({ item, inputValue }) =>
          item.toLowerCase().includes((inputValue ?? '').toLowerCase())
        }
        onChange={({ selectedItem }) => onCauseOfDeathChange(selectedItem ?? '')}
        helperText={
          causeOptions.length === 0
            ? loading || loadFailed
              ? 'Searchable once the ICD-11 list has loaded.'
              : 'Searchable. No ICD-11 list yet.'
            : 'Searchable. Type a code or a word, e.g. "haem".'
        }
        required={causeOptions.length > 0}
      />
    </div>
  );
}

export default CauseFields;
