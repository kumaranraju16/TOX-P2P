import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  user: null,
  userData: null,
  loading: true,
};

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    setUser: (state, action) => {
      state.user = action.payload;
      state.loading = false;
    },
    setUserData: (state, action) => {
      state.userData = action.payload;
    },
    updateUserData: (state, action) => {
      state.userData = { ...state.userData, ...action.payload };
    },
    clearUser: (state) => {
      state.user = null;
      state.userData = null;
      state.loading = false;
    },
  },
});

export const { setUser, setUserData, updateUserData, clearUser } = authSlice.actions;
export default authSlice.reducer;
