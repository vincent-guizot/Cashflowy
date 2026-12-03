import { configureStore, createSlice } from "@reduxjs/toolkit";
const preferences = createSlice({
  name: "preferences",
  initialState: {
    hideBalance: false,
    selectedMonth: new Date().toLocaleDateString("sv-SE").slice(0, 7),
  },
  reducers: {
    toggleBalance(state) {
      state.hideBalance = !state.hideBalance;
    },
    setMonth(state, action) {
      state.selectedMonth = action.payload;
    },
  },
});
export const { toggleBalance, setMonth } = preferences.actions;
export const store = configureStore({
  reducer: { preferences: preferences.reducer },
});
