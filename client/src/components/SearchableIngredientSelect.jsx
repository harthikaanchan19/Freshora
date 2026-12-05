import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ChevronDown, Loader2, Plus, Search, X } from 'lucide-react';

export default function SearchableIngredientSelect({
  allIngredients = [],
  selectedIngredients = [],
  loading = false,
  error = '',
  onRetry,
  onAdd,
  onRemove,
  onOpenNewIngredient,
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const activeIngredients = useMemo(
    () => allIngredients.filter((ing) => ing.is_active !== false),
    [allIngredients]
  );

  const selectedIds = useMemo(
    () => new Set(selectedIngredients.map((item) => item.ingredient_id)),
    [selectedIngredients]
  );

  const ingredientMap = useMemo(
    () => new Map(allIngredients.map((ing) => [ing.id, ing])),
    [allIngredients]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeIngredients.filter((ing) => {
      if (selectedIds.has(ing.id)) return false;
      if (!q) return true;
      return (
        ing.name?.toLowerCase().includes(q) ||
        ing.description?.toLowerCase().includes(q)
      );
    });
  }, [activeIngredients, selectedIds, query]);

  function handleSelect(ing) {
    if (selectedIds.has(ing.id)) return;
    onAdd(ing.id);
    setQuery('');
  }

  return (
    <div ref={containerRef} className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-sm font-medium text-charcoal">
          Ingredients{' '}
          <span className="text-xs font-normal text-muted-text">
            ({activeIngredients.length} available)
          </span>
        </label>
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            onOpenNewIngredient?.(query.trim());
          }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-forest-green hover:underline"
        >
          <Plus className="h-3.5 w-3.5" />
          Add New Ingredient
        </button>
      </div>

      {/* Selected Ingredient Tags */}
      {selectedIngredients.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {selectedIngredients.map((item) => {
            const ing = ingredientMap.get(item.ingredient_id);
            const label = ing?.name || 'Ingredient';
            return (
              <span
                key={item.ingredient_id}
                className="inline-flex items-center gap-1.5 rounded-full border border-leaf-green bg-pale-sage px-3 py-1 text-xs font-medium text-heading-ink"
              >
                <span>{label}</span>
                {ing?.allergen_flag && (
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                    Allergen
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onRemove(item.ingredient_id)}
                  aria-label={`Remove ${label}`}
                  className="rounded-full p-0.5 text-muted-text transition-colors hover:bg-white hover:text-red-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Searchable Dropdown Trigger & Input */}
      <div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-text" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder="Search and select ingredients (e.g. Mango, Banana, Grapes)..."
            className="h-9 w-full rounded-lg border border-soft-border bg-soft-white pr-9 pl-9 text-sm text-charcoal focus:border-forest-green focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle ingredients dropdown"
            className="absolute top-1.5 right-2 rounded p-1 text-muted-text hover:bg-pale-sage"
          >
            <ChevronDown className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {/* Inline Dropdown List (never clipped inside scrollable Modal) */}
        {open && (
          <div className="mt-1.5 overflow-hidden rounded-xl border border-soft-border bg-white shadow-md">
            {loading ? (
              <div className="flex items-center gap-2 px-3.5 py-3 text-xs text-muted-text">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-forest-green" />
                Loading ingredients...
              </div>
            ) : error ? (
              <div className="flex items-center justify-between gap-2 bg-red-50 px-3.5 py-3 text-xs text-red-700">
                <span className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {error}
                </span>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="font-semibold underline hover:text-red-900"
                  >
                    Retry
                  </button>
                )}
              </div>
            ) : (
              <div className="max-h-56 overflow-y-auto divide-y divide-soft-border/60">
                {filteredOptions.length === 0 ? (
                  <div className="px-3.5 py-3 text-xs text-muted-text">
                    {query.trim()
                      ? `No ingredients found matching "${query.trim()}".`
                      : activeIngredients.length === 0
                        ? 'No active ingredients available yet. Add one below.'
                        : 'All available ingredients are already selected.'}
                  </div>
                ) : (
                  filteredOptions.map((ing) => (
                    <button
                      key={ing.id}
                      type="button"
                      onClick={() => handleSelect(ing)}
                      className="flex w-full items-start justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors hover:bg-pale-sage/60"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-heading-ink">{ing.name}</p>
                        {ing.description && (
                          <p className="truncate text-xs text-muted-text">{ing.description}</p>
                        )}
                      </div>
                      {ing.allergen_flag && (
                        <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Allergen
                        </span>
                      )}
                    </button>
                  ))
                )}
              </div>
            )}

            <div className="border-t border-soft-border bg-warm-cream/70 p-2">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenNewIngredient?.(query.trim());
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-forest-green/40 bg-white px-3 py-2 text-xs font-semibold text-forest-green transition-colors hover:bg-pale-sage"
              >
                <Plus className="h-3.5 w-3.5" />
                + Add New Ingredient
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
