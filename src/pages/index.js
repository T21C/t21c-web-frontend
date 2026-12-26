// tuf-search: #pages #index
import { lazy } from 'react';

// Common pages
const HomePage = lazy(() => import('./common/HomePage/HomePage'));
//const HomePageAprils = lazy(() => import('./common/HomePageAprils/HomePage'));
const LevelDetailPage = lazy(() => import('./common/Level/LevelDetailPage/LevelDetailPage'));
const LevelPage = lazy(() => import('./common/Level/LevelPage/LevelPage'));
const SubmissionPage = lazy(() => import('./submissions/SubmissionPage'));
const PassPage = lazy(() => import('./common/Pass/PassPage/PassPage'));
const PassDetailPage = lazy(() => import('./common/Pass/PassDetailPage/PassDetailPage'));
const LeaderboardPage = lazy(() => import('./common/LeaderboardPage/LeaderboardPage'));
const LevelSubmissionPage = lazy(() => import('./submissions/LevelSubmissionPage/LevelSubmissionPage'));
const PassSubmissionPage = lazy(() => import('./submissions/PassSubmissionPage/PassSubmissionPage'));
const PassScoreCalculatorPage = lazy(() => import('./submissions/PassSubmissionPage/PassScoreCalculatorPage'));
const PackPage = lazy(() => import('./common/Pack/PackPage/PackPage'));
const PackDetailPage = lazy(() => import('./common/Pack/PackDetailPage/PackDetailPage'));
const ArtistListPage = lazy(() => import('./common/Artist/ArtistListPage/ArtistListPage'));
const ArtistDetailPage = lazy(() => import('./common/Artist/ArtistDetailPage/ArtistDetailPage'));
const SongListPage = lazy(() => import('./common/Song/SongListPage/SongListPage'));
const SongDetailPage = lazy(() => import('./common/Song/SongDetailPage/SongDetailPage'));
const TournamentListPage = lazy(() => import('./common/Tournament/TournamentListPage/TournamentListPage'));
const TournamentDetailPage = lazy(() => import('./common/Tournament/TournamentDetailPage/TournamentDetailPage'));
const CreatorsListPage = lazy(() => import('./common/CreatorsListPage/CreatorsListPage'));
const CreatorProfilePage = lazy(() => import('./account/CreatorProfilePage/CreatorProfilePage'));
// Account pages
const ProfilePage = lazy(() => import('./account/ProfilePage/ProfilePage'));
const LoginPage = lazy(() => import('./account/LoginPage/LoginPage'));
const RegisterPage = lazy(() => import('./account/RegisterPage/RegisterPage'));
const EditProfilePage = lazy(() => import('./account/settings/EditProfilePage'));
const SettingsLayout = lazy(() => import('./account/settings/SettingsLayout'));
const SettingsIndexRedirect = lazy(() => import('./account/settings/SettingsIndexRedirect'));
const SettingsAccountPage = lazy(() => import('./account/settings/SettingsAccountPage'));
const SettingsSecurityPage = lazy(() => import('./account/settings/SettingsSecurityPage'));
const SettingsSessionsPage = lazy(() => import('./account/settings/SettingsSessionsPage'));
const SettingsPlayerPage = lazy(() => import('./account/settings/SettingsPlayerPage'));
const SettingsCreatorPage = lazy(() => import('./account/settings/SettingsCreatorPage'));
const SettingsBillingPage = lazy(() => import('./account/settings/BillingPage/BillingPage'));
const SettingsPreferencesPage = lazy(() => import('./account/settings/SettingsPreferencesPage'));
const SettingsNotificationsPage = lazy(() => import('./account/settings/SettingsNotificationsPage'));
const SettingsStandingPage = lazy(() => import('./account/settings/SettingsStandingPage'));
const NotificationsPage = lazy(() => import('./account/NotificationsPage/NotificationsPage'));
const MySubmissionsPage = lazy(() => import('./account/MySubmissionsPage/MySubmissionsPage'));
const TufStellarManagePage = lazy(() => import('./account/settings/BillingPage/TufStellarManagePage'));
const ProfileEditRedirect = lazy(() => import('./account/settings/ProfileEditRedirect'));
const EmailVerificationPage = lazy(() => import('./account/EmailVerificationPage/EmailVerificationPage'));
const ForgotPasswordPage = lazy(() => import('./account/ForgotPasswordPage/ForgotPasswordPage'));

const CallbackPage = lazy(() => import('./account/Callback/Callback'));
const OAuthConsentPage = lazy(() => import('./oauth/OAuthConsentPage/OAuthConsentPage'));
const DevelopersLayout = lazy(() => import('./developers/DevelopersLayout'));
const DevelopersHubPage = lazy(() => import('./developers/DevelopersHubPage'));
const DevelopersCreatePage = lazy(() => import('./developers/DevelopersCreatePage'));
const DevelopersAppDetailPage = lazy(() => import('./developers/DevelopersAppDetailPage'));
const DevelopersModsPage = lazy(() => import('./developers/DevelopersModsPage'));
const DevelopersModEditPage = lazy(() => import('./developers/DevelopersModEditPage'));
const AdminOAuthClientsPage = lazy(() => import('./admin/AdminOAuthClientsPage/AdminOAuthClientsPage'));
const KeyboardCatalogPage = lazy(() => import('./admin/KeyboardCatalogPage/KeyboardCatalogPage'));

// Admin pages
const AdminPage = lazy(() => import('./admin/AdminPage/AdminPage'));
const RulesAdminPage = lazy(() => import('./admin/RulesAdminPage/RulesAdminPage'));
const BadgeAdminPage = lazy(() => import('./admin/BadgeAdminPage/BadgeAdminPage'));
const BadgeSectionPage = lazy(() => import('./account/BadgeSectionPage/BadgeSectionPage'));
const AnnouncementPage = lazy(() => import('./admin/AnnouncementPage/AnnouncementPage'));
const BackupPage = lazy(() => import('./admin/BackupPage/BackupPage'));
const DifficultyPage = lazy(() => import('./admin/DifficultyPage/DifficultyPage'));
const CreatorManagementPage = lazy(() => import('./admin/CreatorManagementPage/CreatorManagementPage'));
const TournamentManagementPage = lazy(() => import('./admin/TournamentManagementPage/TournamentManagementPage'));

const ArtistManagementPage = lazy(() => import('./admin/ArtistManagementPage/ArtistManagementPage'));
const SongManagementPage = lazy(() => import('./admin/SongManagementPage/SongManagementPage'));
const SubmissionManagementPage = lazy(() => import('./admin/SubmissionManagementPage/SubmissionManagementPage'));
const RatingPage = lazy(() => import('./admin/RatingPage/RatingPage'));
const LevelRequestsAdminPage = lazy(() => import('./admin/LevelRequestsAdminPage/LevelRequestsAdminPage'));
const RatingZenPage = lazy(() => import('./admin/RatingZenPage/RatingZenPage'));
const AuditLogPage = lazy(() => import('./admin/AuditLogPage/AuditLogPage'));
const CurationPage = lazy(() => import('./admin/Curation/CurationPage/CurationPage'));
const CurationSchedulePage = lazy(() => import('./admin/Curation/CurationSchedulePage/CurationSchedulePage'));
const CurationCssPreviewPage = lazy(() => import('./admin/Curation/CurationCssPreviewPage/CurationCssPreviewPage'));

// Common pages
const CurationPreviewPage = lazy(() => import('./common/CurationPreviewPage/CurationPreviewPage'));

// Misc pages
const AboutUsPage = lazy(() => import('./misc/AboutUsPage/AboutUsPage'));
const PrivacyPolicyPage = lazy(() => import('./misc/PrivacyPolicyPage/PrivacyPolicyPage'));
const TermsOfServicePage = lazy(() => import('./misc/TermsOfServicePage/TermsOfServicePage'));
const HealthCheckPage = lazy(() => import('./misc/HealthCheckPage/HealthCheckPage'));
const AssetsCatalogPage = lazy(() => import('./misc/AssetsPage/AssetsPage'));
const ResourcesPage = lazy(() => import('./misc/ResourcesPage/ResourcesPage'));
const RulesPage = lazy(() => import('./misc/RulesPage/RulesPage'));
const ResourcesEditPage = lazy(() => import('./misc/ResourcesPage/ResourcesEditPage'));
const ModsPage = lazy(() => import('./misc/ModsPage/ModsPage'));
const ModsEditPage = lazy(() => import('./misc/ModsPage/ModsEditPage'));
const ModTagsEditPage = lazy(() => import('./misc/ModsPage/ModTagsEditPage'));
const BotModsEditPage = lazy(() => import('./misc/ModsPage/BotModsEditPage'));
const ModDetailPage = lazy(() => import('./misc/ModsPage/ModDetailPage'));
const TranslationsPage = lazy(() => import('./misc/TranslationsPage/TranslationsPage'));
const TranslationHelperPage = lazy(() => import('./misc/TranslationHelperPage/TranslationHelperPage'));

export {
    // Common pages
    HomePage,
    //HomePageAprils,
    LevelDetailPage,
    LevelPage,
    SubmissionPage,
    PassPage,
    PassDetailPage,
    LevelSubmissionPage,
    PassSubmissionPage,
    PassScoreCalculatorPage,
    LeaderboardPage,
    PackPage,
    PackDetailPage,
    ArtistListPage,
    ArtistDetailPage,
    SongListPage,
    SongDetailPage,
    TournamentListPage,
    TournamentDetailPage,
    CreatorsListPage,
    CreatorProfilePage,
    // Account related pages
    ProfilePage,
    LoginPage,
    RegisterPage,
    EditProfilePage,
    SettingsLayout,
    SettingsIndexRedirect,
    SettingsAccountPage,
    SettingsSecurityPage,
    SettingsSessionsPage,
    SettingsPlayerPage,
    SettingsCreatorPage,
    SettingsBillingPage,
    SettingsPreferencesPage,
    SettingsNotificationsPage,
    SettingsStandingPage,
    NotificationsPage,
    MySubmissionsPage,
    TufStellarManagePage,
    ProfileEditRedirect,
    EmailVerificationPage,
    ForgotPasswordPage,
    CallbackPage,
    OAuthConsentPage,
    DevelopersLayout,
    DevelopersHubPage,
    DevelopersCreatePage,
    DevelopersAppDetailPage,
    DevelopersModsPage,
    DevelopersModEditPage,
    AdminOAuthClientsPage,
    KeyboardCatalogPage,
    
    // Admin pages
    AdminPage,
    RulesAdminPage,
    BadgeAdminPage,
    BadgeSectionPage,
    AnnouncementPage,
    BackupPage,
    DifficultyPage,
    CreatorManagementPage,
    TournamentManagementPage,
    ArtistManagementPage,
    SongManagementPage,
    SubmissionManagementPage,
    RatingPage,
    RatingZenPage,
    LevelRequestsAdminPage,
    AuditLogPage,
    CurationPage,
    CurationSchedulePage,
    CurationCssPreviewPage,
    CurationPreviewPage,
    // Other pages
    AboutUsPage,
    PrivacyPolicyPage,
    TermsOfServicePage,
    HealthCheckPage,
    AssetsCatalogPage,
    ResourcesPage,
    RulesPage,
    ResourcesEditPage,
    ModsPage,
    ModsEditPage,
    ModTagsEditPage,
    BotModsEditPage,
    ModDetailPage,
    TranslationsPage,
    TranslationHelperPage
};
