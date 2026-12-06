import { getRecords, saveRecord, removeRecord } from "./records";
export const budgetsService = {
  list: (filters) => getRecords("budgets", filters),
  save: (record) => saveRecord("budgets", record),
  remove: (id) => removeRecord("budgets", id),
};
