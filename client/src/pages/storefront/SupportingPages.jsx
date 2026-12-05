import { useEffect, useState } from 'react';
import { Leaf } from 'lucide-react';
import { api } from '../../lib/api';
export { default as AboutPage } from './AboutPage';

export function BenefitsPage() {
  const [ingredients, setIngredients] = useState([]);
  useEffect(() => {
    api.get('/store/ingredients').then((res) => setIngredients(res.ingredients || [])).catch(() => {});
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-12 sm:px-6">
      <div>
        <h1 className="font-serif-store text-4xl text-[#193A22]">Ingredients & Transparency</h1>
        <p className="mt-2 text-sm text-[#6C7167]">
          Verified ingredients used across our fresh beverage range.
        </p>
      </div>
      {ingredients.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-10 text-center text-sm text-[#6C7167]">
          Ingredient details will appear here as they are published by our team.
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {ingredients.map((ing) => (
            <div key={ing.id} className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
              <div className="flex items-center gap-2 text-[#254C2B]">
                <Leaf className="h-4 w-4" />
                <h2 className="font-semibold">{ing.name}</h2>
              </div>
              {ing.description && <p className="mt-2 text-xs text-[#6C7167]">{ing.description}</p>}
              {ing.allergen_flag && (
                <p className="mt-2 text-xs font-medium text-amber-800">
                  Allergen note: {ing.allergen_note || 'Contains allergen'}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export { default as ContactPage } from './ContactPage';

export function FaqPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-12 sm:px-6">
      <h1 className="font-serif-store text-4xl text-[#193A22]">Frequently Asked Questions</h1>
      <div className="space-y-4">
        {[
          {
            q: 'Where does FRESHORA currently operate?',
            a: 'FRESHORA is initially launching in Udupi, Karnataka, India, with serviceable areas configured by the store team.',
          },
          {
            q: 'How should fresh juices be stored?',
            a: 'Please follow the storage and shelf-life instructions listed on each product detail page and bottle label.',
          },
        ].map((item) => (
          <div key={item.q} className="rounded-2xl border border-[#E7E6DA] bg-white p-5">
            <h2 className="text-sm font-semibold text-[#193A22]">{item.q}</h2>
            <p className="mt-1 text-sm text-[#6C7167]">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PolicyPage({ title }) {
  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-12 sm:px-6">
      <h1 className="font-serif-store text-4xl text-[#193A22]">{title}</h1>
      <div className="rounded-2xl border border-[#E7E6DA] bg-white p-6 text-sm text-[#6C7167]">
        Official {title.toLowerCase()} terms will be published here once finalized by the FRESHORA business team.
      </div>
    </div>
  );
}
