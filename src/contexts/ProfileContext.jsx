// tuf-search: #ProfileContext #profileContext
import React, { createContext, useState, useEffect, useContext } from 'react';
import {
  PROFILE_FIELDS,
  PROFILE_SETTINGS_KEY,
  readEntitySettings,
  writeEntitySettings,
} from '@/utils/storage/entitySettings';

export const ProfileContext = createContext();

export const ProfileContextProvider = ({ children }) => {
  const [profileSettings, setProfileSettings] = useState(() => {
    try {
      return readEntitySettings(localStorage.getItem(PROFILE_SETTINGS_KEY), PROFILE_FIELDS);
    } catch (e) {
      console.error('Error parsing profile settings:', e);
      return {};
    }
  });

  useEffect(() => {
    writeEntitySettings(localStorage, PROFILE_SETTINGS_KEY, profileSettings, PROFILE_FIELDS);
  }, [profileSettings]);

  // Get settings for a specific player
  const getPlayerSettings = (playerId) => {
    return profileSettings[playerId] || {
      searchQuery: '',
      sortType: 'score',
      sortOrder: 'DESC'
    };
  };

  // Update settings for a specific player
  const updatePlayerSettings = (playerId, settings) => {
    setProfileSettings(prev => ({
      ...prev,
      [playerId]: {
        searchQuery: '',
        sortType: 'score',
        sortOrder: 'DESC',
        ...prev[playerId],
        ...settings,
        touchedAt: Date.now(),
      }
    }));
  };

  // Set search query for a player
  const setSearchQuery = (playerId, query) => {
    updatePlayerSettings(playerId, { searchQuery: query });
  };

  // Set sort type for a player
  const setSortType = (playerId, sortType) => {
    updatePlayerSettings(playerId, { sortType });
  };

  // Set sort order for a player
  const setSortOrder = (playerId, sortOrder) => {
    updatePlayerSettings(playerId, { sortOrder });
  };

  // Clear settings for a specific player
  const clearPlayerSettings = (playerId) => {
    setProfileSettings(prev => {
      const newSettings = { ...prev };
      delete newSettings[playerId];
      return newSettings;
    });
  };

  return (
    <ProfileContext.Provider
      value={{
        profileSettings,
        getPlayerSettings,
        updatePlayerSettings,
        setSearchQuery,
        setSortType,
        setSortOrder,
        clearPlayerSettings
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
};

// Custom hook for easier usage
export const useProfileContext = () => {
  const context = useContext(ProfileContext);
  if (!context) {
    throw new Error('useProfileContext must be used within ProfileContextProvider');
  }
  return context;
};

