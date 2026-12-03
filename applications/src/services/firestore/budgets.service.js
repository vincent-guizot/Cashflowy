import { getRecords, saveRecord, removeRecord } from "./records";
export const budgetsService = {
  list: () => getRecords("budgets"),
  save: (record) => saveRecord("budgets", record),
  remove: (id) => removeRecord("budgets", id),
};
