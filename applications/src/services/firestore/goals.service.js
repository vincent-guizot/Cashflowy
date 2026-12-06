import { getRecords, saveRecord, removeRecord } from "./records";
export const goalsService = {
  list: (filters) => getRecords("goals", filters),
  save: (record) => saveRecord("goals", record),
  remove: (id) => removeRecord("goals", id),
};
