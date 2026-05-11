import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  stats: {
    totalTorrents: 0,
    totalPeers: 0,
    meshTraffic: "0 KB"
  },
  torrents: [],
  notifications: [],
  loading: true
};

const dataSlice = createSlice({
  name: "data",
  initialState,
  reducers: {
    setGlobalStats: (state, action) => {
      state.stats = action.payload;
    },
    setTorrents: (state, action) => {
      state.torrents = action.payload;
      state.loading = false;
    },
    setNotifications: (state, action) => {
      state.notifications = action.payload;
    },
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    resetData: (state) => {
      state.stats = initialState.stats;
      state.torrents = [];
      state.notifications = [];
      state.loading = true;
    }
  }
});

export const { setGlobalStats, setTorrents, setNotifications, setLoading, resetData } = dataSlice.actions;
export default dataSlice.reducer;
