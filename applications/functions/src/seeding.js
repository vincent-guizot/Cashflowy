import { FieldValue } from 'firebase-admin/firestore';
import { APP_PATH, validateTemplate } from './domain.js';
import { SYSTEM_TEMPLATES } from './defaults.js';

/** Separate trusted catalog seed. Never overwrites edited existing templates. */
export async function seedSystemTemplates(db, { apply = false } = {}) {
  return db.runTransaction(async transaction => {
    const refs = SYSTEM_TEMPLATES.map(template => db.doc(`${APP_PATH}/systemBudgetTemplates/${template.id}`));
    const snapshots = await transaction.getAll(...refs);
    const missing = SYSTEM_TEMPLATES.filter((template, index) => !snapshots[index].exists);
    if (apply) {
      for (const template of missing) {
        const { id, ...data } = template;
        validateTemplate(data.categories);
        transaction.create(db.doc(`${APP_PATH}/systemBudgetTemplates/${id}`), { ...data, createdAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      }
    }
    return { applied: apply, created: apply ? missing.map(template => template.id) : [], wouldCreate: missing.map(template => template.id), preserved: snapshots.filter(snapshot => snapshot.exists).map(snapshot => snapshot.id) };
  });
}
