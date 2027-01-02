// i18n translation module — English (en) and Spanish (es)
// Usage: import { t } from './i18n.js'; ${t('key', { param: 'value' })

import { logger } from './utils/logger.js';

// M-11 FIX: Guard environment access for Node-only contexts
const translations = {
  en: {
    // Header & Navigation
    'app.title': 'Calisthenics Mastery',
    'nav.home': 'Home',
    'nav.routines': 'Routines',
    'nav.exercises': 'Exercises',
    'nav.skills': 'Skills',
    'nav.progress': 'Progress',
    'nav.profile': 'Profile',
    'nav.settings': 'Settings',
    'nav.back': 'Back',
    'nav.create': 'Create',

    // Header ARIA labels (M-21 FIX)
    'header.logo': 'logo',
    'header.toggle_dark_mode': 'Toggle dark mode',
    'header.dark_mode_on': 'Dark mode: ON',
    'header.dark_mode_off': 'Dark mode: OFF',
    'header.toggle_language': 'Toggle language',
    'header.main_navigation': 'Main navigation',

    // Theme
    'theme.light': '☀️ Light',
    'theme.dark': '🌙 Dark',

    // Home View
    'home.welcome': 'Welcome back, {{name}}! 👋',
    'home.subtitle': 'Ready to challenge yourself today?',
    'home.stats.total_workouts': 'Total Workouts',
    'home.stats.streak': 'Day Streak',
    'home.stats.pushups': 'Total Push-Ups',
    'home.stats.achievements': 'Achievements Unlocked',
    'home.quick_actions.title': 'Quick Actions',
    'home.quick_actions.start_routine.title': 'Start Routine',
    'home.quick_actions.start_routine.desc': 'Choose from pre-made routines',
    'home.quick_actions.start_routine.aria': 'Start routine',
    'home.quick_actions.create_routine.title': 'Create Routine',
    'home.quick_actions.create_routine.desc': 'Build your custom workout',
    'home.quick_actions.create_routine.aria': 'Create new routine',
    'home.quick_actions.skill_tree.title': 'Skill Tree',
    'home.quick_actions.skill_tree.desc': 'Track your skill progression',
    'home.quick_actions.skill_tree.aria': 'View skill tree',
    'home.quick_actions.browse_exercises.title': 'Browse Exercises',
    'home.quick_actions.browse_exercises.desc': 'Discover new movements',
    'home.quick_actions.browse_exercises.aria': 'Browse exercises',
    'home.featured.title': 'Featured Routines',
    'home.featured.start': 'Start Now',
    'home.featured.desc': 'A comprehensive workout routine designed for all fitness levels.',
    'home.recent.title': 'Recent Activity',
    'home.no_workouts': 'No workouts completed yet. Start your first workout to see activity here!',
    'home.no_workouts.cta': 'Start Workout',
    'home.quote': '"The only bad workout is the one that didn\'t happen."',
    'home.quote_author': '- Unknown',

    // Onboarding
    'onboarding.title': 'Welcome to Calisthenics Mastery',
    'onboarding.subtitle': 'Let\'s personalize your experience',
    'onboarding.name_label': 'Your Name',
    'onboarding.name_placeholder': 'Enter your name',
    'onboarding.skip': 'Skip',
    'onboarding.get_started': 'Get Started',

    // Exercises View
    'exercises.title': 'Exercise Library',
    'exercises.search_placeholder': 'Search exercises...',
    'exercises.filter_category': 'Category',
    'exercises.filter_difficulty': 'Difficulty',
    'exercises.filter_equipment': 'Equipment',
    'exercises.all': 'All',
    'exercises.beginner': 'Beginner',
    'exercises.intermediate': 'Intermediate',
    'exercises.advanced': 'Advanced',
    'exercises.no_results': 'No exercises found.',
    'exercises.add': 'Add Exercise',
    'exercises.search': 'Search exercises...',
    'exercises.filter': 'Filters',
    'exercises.no_found': 'No Exercises Found',
    'exercises.try_adjusting': 'Try adjusting your filters or clearing them to see all exercises.',
    'exercises.no_match': 'No exercises match your current criteria.',
    'exercises.clear_filters': 'Clear Filters',
    'exercises.delete': 'Delete',
    'exercises.filter_title': 'Filter Exercises',
    'exercises.filter_categories': 'Categories',
    'exercises.filter_muscles': 'Muscle Groups',
    'exercises.apply_filters': 'Apply Filters',

    // Exercise Details
    'exercise.details.title': 'Exercise Details',
    'exercise.details.description': 'Description',
    'exercise.details.muscles': 'Muscles',
    'exercise.details.secondary_muscles': 'Secondary Muscles',
    'exercise.details.difficulty': 'Difficulty',
    'exercise.details.equipment': 'Equipment',
    'exercise.details.category': 'Category',
    'exercise.details.form_cues': 'Form Cues',
    'exercise.details.common_mistakes': 'Common Mistakes',
    'exercise.details.prerequisites': 'Prerequisites',
    'exercise.details.progressions': 'Progressions',
    'exercise.details.back': 'Back to Exercises',
    'exercise.details.favorite': 'Favorite',
    'exercise.details.favorited': 'Favorited',
    'exercise.details.add_to_routine': 'Add to Routine',

    // Routines View
    'routines.title': 'Workout Routines',
    'routines.heading': 'Routines',
    'routines.recently_deleted': 'Recently Deleted ({{count}})',
    'routines.recently_deleted_desc':
      'Routines are kept for 30 days and can be restored. After that, they are permanently removed.',
    'routines.edit_aria': 'Edit routine',
    'routines.delete_aria': 'Delete routine',
    'routines.warmup': 'Warmup',
    'routines.exercises': 'Exercises',
    'routines.cooldown': 'Cooldown',
    'routines.unknown': 'Unknown',
    'routines.sets': 'sets',
    'routines.reps': 'reps',
    'routines.rest': 'Rest',
    'routines.restore': 'Restore',
    'routines.delete_forever_btn': 'Delete Forever',
    'routines.this_routine': 'this routine',
    'routines.restore_confirm': 'Restore routine "{{name}}"?',
    'routines.permanent_delete_confirm': 'Permanently delete "{{name}}"? This cannot be undone.',

    'routines.not_found': 'Routine not found. Please refresh the page.',
    'routines.delete_error': 'Failed to delete routine. Please try again.',
    'routines.restore_failed': 'Failed to restore routine',
    'routines.permanently_deleted': 'Routine permanently deleted',
    'routines.permanent_delete_failed': 'Failed to delete routine',
    'routines.delete_forever': 'Delete Forever',
    'routines.my_routines': 'My Routines',
    'routines.custom': 'Custom Routines',
    'routines.no_routines': 'No routines yet. Create your first one!',
    'routines.create': 'Create New Routine',
    'routines.start': 'Start Now',

    // Routine Details
    'routine_details.title': 'Routine Details',
    'routine_details.warmup': 'Warm Up',
    'routine_details.main': 'Main Exercises',
    'routine_details.cooldown': 'Cool Down',
    'routine_details.duration': 'Duration',
    'routine_details.exercises': 'Exercises',
    'routine_details.sets': 'Sets',
    'routine_details.reps': 'Reps',
    'routine_details.rest': 'Rest',
    'routine_details.start': 'Start Workout',
    'routine_details.back': 'Back to Routines',
    'routine_details.sections': 'Sections',
    'routine_details.no_sections': 'No sections defined for this routine.',

    // Active Workout
    'active_workout.title': 'Active Workout',
    'active_workout.warmup': 'Warm Up',
    'active_workout.main': 'Main',
    'active_workout.cooldown': 'Cool Down',
    'active_workout.set': 'Set',
    'active_workout.of': 'of',
    'active_workout.complete_set': 'Complete Set',
    'active_workout.skip_exercise': 'Skip Exercise',
    'active_workout.finish': 'Finish Workout',
    'active_workout.timer': 'Timer',
    'active_workout.rest': 'Rest',
    'active_workout.hiit': 'HIIT',
    'active_workout.exercise': 'Exercise',
    'active_workout.progress': 'Progress',
    'active_workout.next_set': 'Next Set',
    'active_workout.adjust': 'Adjust',
    'active_workout.swap_exercise': 'Swap Exercise',
    'active_workout.no_active_workout': 'No active workout.',
    'active_workout.exercise_data_not_found': 'Exercise data not found.',
    'active_workout.exercise_not_found': 'Exercise not found.',
    'active_workout.confirm_leave':
      'You have an active workout in progress. Are you sure you want to leave?',

    // Workout Modals
    'workout_modal.current_sets': 'Current Sets: {{count}}',
    'workout_modal.no_change_reps': '(No change to reps)',
    'workout_modal.select_replacement': 'Select a replacement exercise:',
    'workout_modal.select_exercise': '-- Select Exercise --',
    'workout_modal.suggestions_title': '⭐ Suggestions based on same muscle groups:',
    'workout_modal.suggestions_hint':
      '⭐ Marked exercises target the same muscle groups as your current exercise',
    'toast.work_time': 'Work time!',
    'toast.rest_time': 'Rest time!',

    // Exercise suggestion reasons
    'suggestion.reason.same_difficulty': 'Same difficulty level',
    'suggestion.reason.slightly_easier': 'Slightly easier alternative',
    'suggestion.reason.slightly_harder': 'Slightly harder alternative',
    'suggestion.reason.much_easier': 'Much easier alternative',
    'suggestion.reason.much_harder': 'Much harder alternative',
    'suggestion.reason.alternative_difficulty': 'Alternative difficulty',
    'suggestion.reason.muscles': 'targets {{count}} same muscle group(s)',

    // Workout Completion
    'completion.title': 'Workout Complete! 🎉',
    'completion.congrats': 'Great job, {{name}}!',
    'completion.duration': 'Duration',
    'completion.exercises': 'Exercises Completed',
    'completion.total_reps': 'Total Reps',
    'completion.rate': 'Rate this workout',
    'completion.rate_beginner': 'Too Easy',
    'completion.rate_just_right': 'Just Right',
    'completion.rate_advanced': 'Too Hard',
    'completion.save': 'Save Workout',
    'completion.home': 'Back to Home',
    'completion.skip': 'Skip Logging',

    // Workout Summary
    'summary.title': 'Workout Summary',
    'summary.back': 'Back to Home',
    'summary.date': 'Date',
    'summary.duration': 'Duration',
    'summary.exercises': 'Exercises',
    'summary.rating': 'Rating',
    'summary.no_data': 'No workout data available.',
    'workout_detail.not_found': 'Workout not found.',
    // Skill Modules
    'skills.title': 'Skill Modules',
    'skills.browse': 'Browse all skill modules',
    'skills.exercises': 'exercises',
    'skills.prerequisites': 'Prerequisites',
    'skills.complete': 'Complete',
    'skills.in_progress': 'In Progress',
    'skills.locked': 'Locked',
    'skills.back': 'Back to Skills',

    // Skills Tree
    'skills_tree.title': 'Skills Tree',
    'skills_tree.zoom_in': 'Zoom in',
    'skills_tree.zoom_out': 'Zoom out',
    'skills_tree.reset_view': 'Reset view',
    'skills_tree.undefined': 'Undefined',
    'skills_tree.load_error': 'Unable to load exercises. Please try again later.',
    'skills_tree.exercise_progression': 'Exercise Progression Tree',
    'skills_tree.back': 'Back to Skills',
    'skills_tree.module': 'Module',
    'skills_tree.exercise': 'Exercise',
    'skills_tree.all_categories': 'All Categories',
    'skills_tree.all_difficulties': 'All Difficulties',

    // Progress & Analytics
    'progress.not_enough_data': 'Not enough data',
    'progress.progression_reason': 'You\'re averaging {{reps}} reps. Consider increasing weight!',
    'progress.keep_training': 'Keep training at current weight',
    'progress.title': 'Progress & Analytics',
    'progress.total_workouts': 'Total Workouts',
    'progress.current_streak': 'Day Streak',
    'progress.upcoming': 'Scheduled',
    'progress.completion_rate': 'Completion',
    'progress.weekly_volume': 'Weekly Volume',
    'progress.exercise_prs': 'Exercise PRs',
    'progress.weight_progress': 'Weight Progress',
    'progress.weight_progress_exercises': 'Weight Progression by Exercise',
    'progress.weight_progress.description':
      'Track your weight progression across exercises. Shows volume (reps × weight) over time for exercises where you\'ve used weight.',
    'progress.weight_progress.empty':
      'No weight data yet. Start adding weight to your exercises to track progression!',
    'progress.muscle_balance': 'Muscle Balance',
    'progress.duration_trends': 'Duration Trends',
    'progress.schedules': 'Schedules',
    'progress.schedule_workout': 'Schedule a Workout',
    'progress.recurring': 'Recurring',
    'progress.top_prs': 'Top Personal Records',
    'progress.muscle_details': 'Muscle Group Details',
    'progress.upcoming_workouts': 'Upcoming Workouts',
    'progress.recurring_workouts': 'Recurring Workouts',
    'progress.day_of_week': [
      'Sunday',
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
    ],
    'progress.scheduled_success': 'Workout scheduled successfully!',
    'progress.duration_stats': 'Duration Statistics',
    'progress.avg_duration': 'Average Duration',
    'progress.max_duration': 'Longest Workout',
    'progress.min_duration': 'Shortest Workout',

    // Progress chart labels (M-06 FIX)
    'progress.chart.weekly_volume.title': 'Weekly Volume',
    'progress.chart.weekly_volume.label': 'Week of {{week}}',
    'progress.chart.weekly_volume.dataset': 'Total Volume (kg)',
    'progress.chart.exercise_pr.title': 'Top Exercise PRs (1RM)',
    'progress.chart.exercise_pr.dataset': 'Estimated 1RM (kg)',
    'progress.chart.muscle_balance.title': 'Muscle Group Balance',
    'progress.chart.duration_trends.title': 'Workout Duration Trends',
    'progress.chart.duration_trends.dataset': 'Duration (minutes)',
    'progress.chart.exercise_progression.title': 'Progression: {{name}}',
    'progress.chart.exercise_progression.error': 'exerciseId required for exercise progression',
    'progress.chart.exercise_progression.weight': 'Weight (kg)',
    'progress.chart.exercise_progression.volume': 'Volume (kg)',
    'progress.chart.unknown_type': 'Unknown chart type',
    'progress.unknown_exercise': 'Unknown Exercise',
    'progress.workouts_with_weight': 'workouts with weight',
    'progress.max_weight': 'Max weight',
    'progress.total_volume': 'Total volume',

    // Settings
    'settings.title': 'Settings',
    'settings.units': 'Units',
    'settings.unit_system': 'Unit System',
    'settings.notifications': 'Notifications',
    'settings.enable_notifications': 'Enable Notifications',
    'settings.workout_reminders': 'Workout Reminders',
    'settings.achievement_notifications': 'Achievement Notifications',
    'settings.appearance': 'Appearance',
    'settings.theme': 'Theme',
    'settings.font_size': 'Font Size',
    'settings.voice_cues': 'Voice Cues',
    'settings.enable_voice_cues': 'Enable Voice Cues',
    'settings.timer_feedback': 'Timer Feedback',
    'settings.timer_feedback_desc':
      'Controls all timer feedback modalities (sound, vibration, visual)',
    'settings.enable_timer_feedback': 'Enable All Timer Feedback',
    'settings.timer_sound': 'Rest Timer Sound',
    'settings.timer_vibration': 'Rest Timer Vibration',
    'settings.data_management': 'Data Management',
    'settings.export_data': 'Export Data',
    'settings.import_data': 'Import Data',
    'settings.clear_data': 'Clear All Data',
    'settings.about': 'About',
    'settings.app_version': 'Version',
    'settings.app_description':
      'Calisthenics Mastery - Your personal trainer for bodyweight exercises',
    'settings.units_updated': 'Units updated',
    'settings.theme_updated': 'Theme updated',
    'settings.font_size_updated': 'Font size updated',
    'settings.data_exported': 'Data exported successfully!',
    'settings.confirm_import': 'This will replace your current data. Continue?',
    'settings.data_imported': 'Data imported successfully! Please refresh the page.',
    'settings.refresh_prompt': 'Please refresh the page to apply changes. Refresh now?',
    'settings.import_error': 'Failed to import data: ',
    'settings.confirm_clear':
      'Are you sure you want to clear all your data? This cannot be undone!',
    'settings.data_cleared': 'All data cleared. Please refresh the page.',

    // Profile
    'profile.title': 'Profile',
    'profile.data_management': 'Data Management',
    'profile.delete_workout_aria': 'Delete workout',
    'profile.data_management_desc':
      'Backup & Restore: Export your workout history and routines, or restore from a backup file.',
    'profile.export_import': '📤 Export / Import Data',
    'profile.notifications': 'Notifications',
    'profile.notifications_desc':
      'Receive reminders for rest timers, workout streaks, and scheduled workouts.',
    'profile.enable_notifications': 'Enable Notifications',
    'profile.name': 'Name',
    'profile.level': 'Level',
    'profile.storage_usage': 'Storage Usage',
    'profile.clear_data': 'Clear All Data',
    'profile.body_metrics': 'Body Metrics',
    'profile.weight': 'Weight (kg/lbs):',
    'profile.weight_placeholder': 'e.g., 70',
    'profile.body_fat': 'Body Fat (%)',
    'profile.body_fat_placeholder': 'e.g., 15',
    'profile.add_metric': 'Add Metric',
    'profile.metrics_date': 'Date',
    'profile.metrics_weight': 'Weight',
    'profile.metrics_body_fat': 'Body Fat',
    'profile.metrics_action': 'Action',
    'profile.metrics_delete': 'Delete',
    'profile.no_metrics': 'No metrics logged yet.',
    'profile.achievements': 'Achievements',
    'profile.potential_achievements': 'Potential Achievements',
    'profile.no_achievements': 'No achievements unlocked yet. Complete workouts to earn them!',
    'profile.no_potential': 'No achievements unlocked yet.',
    'profile.workout_history': 'Workout History',
    'profile.no_workouts': 'No workouts completed yet.',
    'profile.back_to_home': 'Back to Home',
    'profile.weight_validation': 'Please enter a valid weight.',
    'profile.body_fat_validation': 'Please enter a valid body fat percentage.',
    'profile.body_fat_range': 'Body fat percentage must be between 0 and 100',
    // Validation messages
    'validation.name_required': 'Exercise name is required',
    'validation.name_min': 'Exercise name must be at least 2 characters',
    'validation.name_max': 'Exercise name must not exceed {{max}} characters',
    'validation.invalid_chars': 'Invalid characters detected',
    'validation.description_max': 'Description must not exceed {{max}} characters',
    'validation.url_invalid': 'Please enter a valid URL or relative path',
    'validation.skill_required': 'Skill category is required',
    'validation.number_invalid': 'Must be a valid number',
    'validation.number_negative': 'Cannot be negative',
    'validation.number_max': 'Value too large (max {{max}})',
    'validation.required': 'This field is required',
    'validation.min_value': 'Minimum value is {{min}}',
    'validation.max_value': 'Maximum value is {{max}}',
    'validation.min_length': 'Minimum length is {{min}}',
    'validation.max_length': 'Maximum length is {{max}}',
    'profile.weight_performance_correlation': 'Weight vs Performance',
    'profile.weight_performance_desc':
      'Green line shows your weight over time. Blue bars show total reps completed in workouts on the same day.',

    // Builder
    'builder.title': 'Create Routine',
    'builder.name': 'Routine Name',
    'builder.name_placeholder': 'My Workout',
    'builder.description': 'Description',
    'builder.description_placeholder': 'What does this routine target?',
    'builder.difficulty': 'Difficulty',
    'builder.duration': 'Duration',
    'builder.duration_placeholder': 'e.g., 30 min',
    'builder.category': 'Category',
    'builder.add_exercise': 'Add Exercise',
    'builder.remove': 'Remove',
    'builder.save': 'Save Routine',
    'builder.back': 'Back to Routines',
    'builder.sets': 'Sets',
    'builder.reps': 'Reps',
    'builder.rest': 'Rest (sec)',
    'builder.no_exercises': 'No exercises added yet.',
    'builder.search_placeholder': 'Search exercises...',
    'builder.section_name': 'Section Name',
    'builder.section_placeholder': 'e.g., Warm Up',
    'builder.add_section': 'Add Section',
    'builder.delete_section': 'Delete Section',

    // Export/Import
    'export_import.title': 'Export / Import Data',
    'export_import.export_desc': 'Download all your workout data as a JSON backup file.',
    'export_import.export_btn': '📤 Export Data',
    'export_import.import_desc': 'Upload a backup file to restore or merge your data.',
    'export_import.import_btn': '📥 Import Data',
    'export_import.clear_desc':
      'Permanently delete all stored data including workout history, routines, and settings.',
    'export_import.clear_btn': '🗑️ Clear All Data',
    'export_import.clear_confirm': 'Are you sure? This cannot be undone.',
    'export_import.back': 'Back to Profile',
    'export_import.export_success': 'Data exported successfully!',
    'export_import.import_success': 'Data imported successfully!',
    'export_import.clear_success': 'All data cleared.',
    'export_import.validation_error': 'Invalid backup file format.',
    'export_import.merge': 'Merge with existing data',

    // Error View
    'error.title': 'Something went wrong',
    'error.message': 'An error occurred while loading this page.',
    'error.page_not_found': 'Page not found. The requested route does not exist.',
    'error.load_failed': 'Failed to load {{item}}. Please check your connection.',
    'error.load_exercises_failed': 'Failed to load exercises. Please check your connection.',
    'error.load_routines_failed': 'Failed to load routines. Please check your connection.',
    'error.load_categories_failed': 'Failed to load categories. Please check your connection.',
    'error.load_muscles_failed': 'Failed to load muscles. Please check your connection.',
    'error.load_equipment_failed': 'Failed to load equipment. Please check your connection.',
    'error.load_difficulties_failed': 'Failed to load difficulties. Please check your connection.',
    'error.load_modules_failed': 'Failed to load skill modules. Please check your connection.',
    'error.save_failed': 'Failed to save. Please try again.',
    'error.delete_failed': 'Failed to delete. Please try again.',
    'error.update_failed': 'Failed to update. Please try again.',
    'error.create_failed': 'Failed to create. Please try again.',
    'error.restore_failed': 'Failed to restore. Please try again.',
    'error.permanent_delete_failed': 'Failed to permanently delete. Please try again.',
    'error.back': 'Back to Home',
    'error.go_home': 'Go Home',

    // Toast messages
    'toast.exercise_added': 'Exercise added to routine',
    'toast.exercise_removed': 'Exercise removed from routine',
    'toast.routine_saved': 'Routine saved!',
    'toast.routine_deleted': 'Routine deleted.',
    'toast.undo': 'Undo',
    'toast.set_completed': 'Set completed!',
    'toast.workout_saved': 'Workout saved!',
    'toast.workout_save_error': 'Failed to save workout. Your data may not be backed up.',
    'toast.module_saved': 'Module saved!',
    'toast.module_deleted': 'Module deleted.',
    'toast.exercise_favorite': 'Exercise toggled favorite',

    // Undo Service
    'undo_service.exercise': 'Exercise',
    'undo_service.module': 'Module',
    'undo_service.routine': 'Routine',
    'undo_service.body_metric': 'Body Metric',
    'undo_service.workout': 'Workout',
    'undo_service.item': 'Item',
    'undo_service.deleted': 'deleted',
    'undo_service.undo': 'Undo',
    'undo_service.restore_failed': 'Restore failed - item may already exist',
    'undo_service.restore_error': 'Failed to restore item',

    // Common / shared
    'common.loading': 'Loading...',
    'common.cancel': 'Cancel',
    'common.save': 'Save',
    'common.delete': 'Delete',
    'common.edit': 'Edit',
    'common.create': 'Create',
    'common.restore': 'Restore',
    'common.confirm': 'Confirm',
    'common.search': 'Search',
    'common.none': 'None',
    'common.error': 'Error',
    'common.success': 'Success',
    'common.warning': 'Warning',
    'common.info': 'Info',
    'common.clear': 'Clear',
    'common.view': 'View',
    'common.start': 'Start',
    'common.add': 'Add',
    'common.remove': 'Remove',
    'common.back': 'Back',
    'common.select_routine': 'Select Routine',
    'common.schedule': 'Schedule',
    'common.close': 'Close',
    'common.select_date': 'Please select a date',
    'state.storage_full':
      'Local storage is full. Your recent changes are saved in the app database; export a backup to free space.',
    'database.update_blocked':
      'Database update is blocked by another tab. Close other app tabs and try again.',
    'database.version_changed': 'The app database was updated in another tab. Reload to continue.',

    // Workout workflow
    'workflow.confirm_finish': 'Are you sure you want to finish this workout?',
    'workflow.confirm_skip': 'Skip this exercise?',

    // Module Admin
    'module_admin.title_create': 'Create Module',
    'module_admin.title_edit': 'Edit Module',
    'module_admin.name': 'Module Name',
    'module_admin.name_placeholder': 'e.g., Push-Up Progression',
    'module_admin.description': 'Description',
    'module_admin.description_placeholder': 'Describe this module...',
    'module_admin.exercises': 'Exercises',
    'module_admin.add_exercise': 'Add Exercise',
    'module_admin.remove': 'Remove',
    'module_admin.save': 'Save Module',
    'module_admin.back': 'Back',
    'module_admin.no_exercises': 'No exercises added.',
    'module_admin.not_found': 'Module not found. Redirecting to module list.',
    'module_admin.load_error': 'Error loading module: ',
    'module_admin.no_exercises_desc':
      'No exercises selected. Use the filter below to find and select exercises.',
    'module_admin.enter_name': 'Please enter a module name.',
    'module_admin.select_exercise': 'Please select at least one exercise for this module.',
    'module_admin.updated': 'Module updated successfully!',
    'module_admin.update_error': 'Error updating module: ',
    'module_admin.created': 'Module created successfully!',
    'module_admin.create_error': 'Error creating module: ',
    'module_admin.unknown_difficulty': 'Unknown difficulty',
    'module_admin.basic_info': 'Basic Information',
    'module_admin.difficulty': 'Difficulty',
    'module_admin.category': 'Category',
    'module_admin.select_category': 'Select Category...',
    'module_admin.delete_action': 'This action cannot be undone.',

    'module_admin.deleted': 'Module deleted successfully',
    'module_admin.delete_confirm': 'Are you sure you want to delete this module?',

    'module_admin.delete_error': 'Error deleting module: ',
    // Shared Workout
    'shared_workout.title': 'Shared Workout',
    'shared_workout.not_found': 'Workout Not Found',
    'shared_workout.not_found_desc':
      'The shared workout you\'re looking for doesn\'t exist or has been removed.',
    'shared_workout.back': 'Back to Home',
    'shared_workout.shared_on': 'Shared on',
    'shared_workout.comments': 'Comments',
    'shared_workout.no_comments': 'No comments yet. Be the first to comment!',
    'shared_workout.your_name': 'Your name',
    'shared_workout.write_comment': 'Write a comment...',
    'shared_workout.post_comment': 'Post Comment',
    'shared_workout.not_logged': 'Not logged',
    'shared_workout.enter_name_comment': 'Please enter both a name and comment.',
    'shared_workout.comment_save_error': 'Failed to save comment.',
    'shared_workout.target': 'Target:',
    'shared_workout.completed': 'Completed:',
    'shared_workout.sets_reps': '{{sets}} sets ✕ {{reps}} reps',
    'shared_workout.reps_per_set': '{{reps}} reps per set',

    // Routine Details
    'routine_details.edit': 'Edit Routine',
    'routine_details.copy': '📋 Copy Routine',
    'routine_details.generate_warmup': '🔄 Auto Warm-up',
    'routine_details.delete': 'Delete Routine',
    'routine_details.target_muscles': 'Target Muscles',
    'routine_details.exercises_section': 'Exercises',
    'routine_details.unknown_exercise': 'Unknown Exercise (ID: ',
    'routine_details.routine_copy_clipboard': 'Routine copied to clipboard!',
    'routine_details.routine_copy_failed': 'Failed to copy routine to clipboard.',
    'routine_details.delete_confirm': 'Are you sure you want to delete ',
    'routine_details.delete_action': 'This action cannot be undone.',
    'routine_details.delete_success': 'Routine deleted successfully!',
    'routine_details.delete_error': 'Error deleting routine: ',

    // Admin
    'admin.title': 'Module Administration',
    'admin.create': 'Create Module',

    // Builder
    'builder.back_routines': 'Back to Routines',
    'builder.back_modules': 'Back to Modules',
    'builder.create_new': 'Create New Routine',
    'builder.edit_routine': 'Edit Routine',
    'builder.edit_module': 'Edit Module',
    'builder.routine_name': 'Routine Name',
    'builder.module_name': 'Module Name',
    'builder.enter_name': 'Enter name...',
    'builder.routine_details': 'Routine Details',
    'builder.module_details': 'Module Details',
    'builder.select_category': 'Select Category...',
    'builder.select_difficulty': 'Select Difficulty...',
    'builder.duration_minutes': 'Duration (minutes)',
    'builder.selected_exercises': 'Selected Exercises (drag to reorder)',
    'builder.no_exercises_selected': 'No Exercises Selected Yet',
    'builder.select_exercises_desc':
      'Select exercises from the list below to build your routine or module.',
    'builder.available_exercises': 'Available Exercises',
    'builder.no_exercises_available': 'No exercises available',
    'builder.search_available': 'Search available exercises...',
    'builder.create_routine_btn': 'Create Routine',
    'builder.update_routine_btn': 'Update Routine',
    'builder.save_module_btn': 'Save Module',
    'builder.no_exercises_selected_yet': 'No exercises selected yet.',
    'builder.remove_confirm': 'Are you sure you want to remove ',
    'builder.remove_from_routine': ' from this routine? This will not delete the exercise itself.',
    'builder.enter_name_error': 'Please enter a name.',
    'builder.select_exercise_error': 'Please select at least one exercise.',
    'builder.enter_description_error': 'Please enter a description for the routine.',
    'builder.module_updated': 'Module updated successfully!',
    'builder.module_created': 'New module created successfully!',
    'builder.routine_created': 'New routine created and saved successfully!',
    'builder.routine_error': 'Error creating routine: ',
    'builder.routine_not_found': 'Routine not found!',
    'builder.routine_updated': 'Routine updated and saved successfully!',
    'builder.routine_update_error': 'Error updating routine: ',
    'builder.save_error': 'Error saving module: ',
    'builder.unsaved_changes_confirm': 'You have unsaved changes. Are you sure you want to leave?',

    // Export/Import
    'export_import.header': 'Export & Import',

    // Exercise Details
    'exercise_details.no_description': 'No description available.',
    'exercise_details.none_specified': 'None specified',
    'exercise_details.progression_none': 'None - you\'ve mastered this exercise!',
    'exercise_details.image': 'image',
    'exercise_details.not_found': 'Exercise not found.',
    'exercise_details.exercise_information': 'Exercise Information',
    'exercise_details.progression_chain': 'Progression Chain',
    'exercise_details.performance_history': 'Performance History',
    'exercise_details.muscle_engagement': 'Muscle Engagement',
    'exercise_details.front_view': 'Front View',
    'exercise_details.back_view': 'Back View',
    'exercise_details.skill_level': 'Skill Level: ',
    'exercise_details.equipment_label': 'Equipment: ',
    'exercise_details.categories_label': 'Categories: ',
    'exercise_details.muscles_targeted': 'Muscles Targeted: ',
    'exercise_details.form_cues_label': 'Form Cues: ',
    'exercise_details.common_mistakes_label': 'Common Mistakes to Avoid: ',
    'exercise_details.prerequisites_label': 'Prerequisites: ',
    'exercise_details.progressions_label': 'Progressions (Next Steps): ',
    'exercise_details.date_label': 'Date: ',
    'exercise_details.reps_label': 'Total Reps: ',
    'exercise_details.no_form_cues': 'No form cues provided',
    'exercise_details.no_common_mistakes': 'No common mistakes noted',
    'exercise_details.no_data': 'No data',
    'exercise_details.prereq_none': 'None - this is a starting exercise',
    'exercise_details.favorite': 'Favorite',
    'exercise_details.muscular_system_front': 'Muscular System Front',
    'exercise_details.muscular_system_back': 'Muscular System Back',

    // Workout Completion
    'completion.unknown_exercise': 'Unknown Exercise',
    'completion.unknown': 'Unknown',

    // Workout Summary
    'summary.custom_workout': 'Custom Workout',

    // Skill Module Detail
    'skill_module_detail.no_description': 'No description available.',
    'skill_module_detail.category': 'Category',
    'skill_module_detail.difficulty': 'Difficulty',
    'skill_module_detail.na': 'N/A',
    'skill_module_detail.mixed': 'mixed',

    // Skill Modules
    'skill_modules.uncategorized': 'Uncategorized',
    'skill_modules.load_error': 'Error loading modules.',

    // Onboarding
    'onboarding.name_validation': 'Please enter your name.',
    'onboarding.welcome': 'Welcome to Calisthenics Mastery',
    'onboarding.fitness_level': 'Fitness Level',

    // Data labels (dynamic)
    'data.pushup': 'Push-Up',
    'data.dip': 'Dip',
    'data.handstand': 'Handstand',
    'data.pullup': 'Pull-Up',
    'data.core': 'Core',
    'data.planche': 'Planche',
    'data.front_lever': 'Front Lever',

    // Upgrade prompt (SW update)
    'sw_update.message': 'A new version of the app is available. Would you like to update?',
    'sw_update.yes': 'Update',
    'sw_update.no': 'Not now',

    // Routine builder types
    'routine_type.push': 'Push',
    'routine_type.pull': 'Pull',
    'routine_type.core': 'Core',
    'routine_type.legs': 'Legs',
    'routine_type.cardio': 'Cardio',
    'routine_type.full_body': 'Full Body',
    'routine_type.custom': 'Custom',

    // Difficulty labels
    'difficulty.beginner': 'Beginner',
    'difficulty.intermediate': 'Intermediate',
    'difficulty.advanced': 'Advanced',

    // Install Banner
    'install_banner.title': 'Install App',
    'install_banner.description': 'Get offline access and a better experience!',
    'install_banner.install': 'Install',
    'install_banner.later': 'Later',
    // Update Banner
    'update_banner.title': 'Update Available',
    'update_banner.description':
      'A new version is ready. Reload to get the latest features and improvements.',
    'update_banner.reload': 'Reload',
    'update_banner.later': 'Later',

    // Voice Cues
    'voice_cue.rest_complete': 'Rest complete. Ready for next set?',
    'voice_cue.next_exercise': 'Next exercise: {{name}}',
    'voice_cue.workout_start': 'Starting workout: {{name}}. Good luck!',
    'voice_cue.rep': 'Rep {{count}}',
    'workout.hiit_mode': 'HIIT/Tabata Mode',
    'workout.work_time': 'Work Time',
    'workout.start_interval': 'Start Interval',
    'workout.running': 'Running...',
    'workout.phase_work': 'WORK',
    'workout.phase_rest': 'REST',
    'workout.phase_complete': 'COMPLETE',
    'workout.phase_ready': 'READY',
    'workout.round': 'Round {{current}}/{{total}}',
    'voice_cue.workout_complete': 'Workout complete: {{name}}. Great job!',
    'voice_cue.set_reminder': 'Set {{current}} of {{total}}',
    'voice_cue.hiit_work': 'Work phase: {{seconds}} seconds',
    'voice_cue.hiit_rest': 'Rest phase: {{seconds}} seconds',
    'voice_cue.rest_start': 'Rest timer started: {{seconds}} seconds',
    'voice_cue.cooldown_start': 'Starting cooldown. Keep moving!',
    'voice_cue.achievement_unlocked': 'Achievement unlocked: {{name}}. {{description}}',

    // Achievements (M-03 FIX)
    'achievement.first_workout.name': 'First Blood',
    'achievement.first_workout.description': 'Complete your first workout',
    'achievement.week_consistent.name': 'Consistent Week',
    'achievement.week_consistent.description': 'Work out 3 times in one week',
    'achievement.five_workouts.name': 'Five Star',
    'achievement.five_workouts.description': 'Complete 5 workouts total',
    'achievement.ten_workouts.name': 'Ten Strong',
    'achievement.ten_workouts.description': 'Complete 10 workouts total',
    'achievement.pushup_master.name': 'Push-Up Master',
    'achievement.pushup_master.description': 'Complete 1000 total push-ups',
    'achievement.easy_breezy.name': 'Easy Breezy',
    'achievement.easy_breezy.description': 'Rate a workout as "Too Easy"',
    'achievement.challenge_accepted.name': 'Challenge Accepted',
    'achievement.challenge_accepted.description': 'Rate a workout as "Too Hard"',
    'achievement.twenty_workouts.name': 'Beast Mode',
    'achievement.twenty_workouts.description': 'Complete 20 workouts total',
    'achievement.fifty_workouts.name': 'Legend',
    'achievement.fifty_workouts.description': 'Complete 50 workouts total',
    'achievement.unlocked': 'Achievement Unlocked: {{name}}! {{description}}',

    // AI Workout
    ai_not_supported: 'Camera access is not supported in this browser.',
    ai_config_unavailable:
      'AI form tracking is not available for this exercise yet. Choose another exercise.',
    ai_config_load_error: 'Failed to load AI exercise configurations.',
    ai_form_tracking: 'AI Form Tracking',
    ai_stop: 'Stop',
    ai_select_exercise: 'Select Exercise',
    ai_select_exercise_prompt: 'Choose an exercise to track...',
    ai_initializing: 'Initializing camera and pose detection...',
    ai_reps: 'Reps',
    ai_form_score: 'Form Score',
    ai_target_reps: 'Target Reps',
    ai_waiting: 'Waiting for camera...',
    ai_auto_advance_enabled: 'Auto-advance when target reps reached',
    ai_info: 'Tips for best results:',
    ai_info_lighting: 'Ensure good lighting on your body',
    ai_info_full_body: 'Keep your full body visible in the camera frame',
    ai_info_contrast: 'Wear contrasting clothing against your background',
    ai_camera_error: 'Failed to access camera. Please allow camera permissions.',
    ai_camera_not_allowed:
      'Camera permission was denied. Please allow camera access in your browser settings and try again.',
    ai_camera_not_found: 'No camera found on this device.',
    ai_camera_in_use: 'Camera is in use by another app. Close other camera apps and try again.',
    ai_model_load_error: 'AI model failed to load. Check your connection and try again.',
    ai_offline_error:
      'AI tracking requires internet connection for first load. Please connect and try again.',
    ai_start_camera: 'Allow Camera Access',
    ai_permission_explainer:
      'AI form tracking needs camera access to analyze your form in real time.',
    ai_try_again: 'Try Again',
    ai_retry: 'Retry',
    ai_tracking_active: 'Tracking active',
    ai_tracking_lost: 'Tracking lost - reposition yourself',
    ai_confidence: 'Confidence',
    ai_mode: 'AI Mode',
    ai_start_tracking: 'Start Tracking',
    ai_stop_tracking: 'Stop Tracking',
    ai_rep_count: 'Rep {{count}}',
    ai_target_reached: 'Target reps reached: {{count}}!',
    ai_overlay_init_failed: 'Failed to initialize overlay: {{error}}',
    'toast.ai_reps_completed': 'Target reps reached: {{count}}!',

    // Summary View
    'summary.complete_title': 'Workout Complete!',
    'summary.completed_exercises': 'You completed {{count}} exercises today! Great work!',
    'summary.total_volume': 'Total Volume:',
    'summary.recent_achievements': '🎉 Recent Achievements',
    'summary.feedback_heading': 'How was today\'s workout?',
    'summary.feedback_instruction': 'Rate the difficulty to help us improve your future workouts:',
    'summary.rating_easy': 'Too Easy',
    'summary.rating_right': 'Just Right',
    'summary.rating_hard': 'Too Hard',
    'summary.copy_clipboard': '📋 Copy to Clipboard',
    'summary.view_progress': '📈 View Progress',
    'summary.view_profile': 'View Profile',
    'summary.suggestion_easy_title': '💡 Suggestion: Try to Increase Intensity!',
    'summary.suggestion_easy_intro': 'If today felt too easy, consider:',
    'summary.suggestion_easy_1': 'Adding more sets or reps to your exercises',
    'summary.suggestion_easy_2': 'Reducing rest time between sets (e.g., from 60s to 45s)',
    'summary.suggestion_easy_3': 'Progressing to a harder variation of exercises',
    'summary.suggestion_easy_4': 'Moving to an intermediate routine next time',
    'summary.suggestion_right_title': '👍 Perfect! Keep This Up!',
    'summary.suggestion_right_desc':
      'Your current routine seems well-suited to your fitness level. Continue with it for the next 2-3 weeks, then consider progressing to a slightly harder routine or adding volume.',
    'summary.suggestion_hard_title': '💪 Good Job! Try These Adjustments:',
    'summary.suggestion_hard_intro': 'If today felt too hard, consider:',
    'summary.suggestion_hard_1': 'Reducing the number of sets (e.g., from 3 to 2)',
    'summary.suggestion_hard_2': 'Using easier exercise variations',
    'summary.suggestion_hard_3': 'Increasing rest time between sets',
    'summary.suggestion_hard_4': 'Moving to a beginner routine for now',

    // Workout Completion
    'completion.no_active': 'No active workout to complete.',
    'completion.achievement_unlocked': '🎉 Achievement Unlocked: {{name}}! {{description}}',
    'completion.stats_title': '📊 Workout Statistics',
    'completion.total_duration': 'Total Duration:',
    'completion.total_sets': 'Total Sets Completed:',
    'completion.avg_rest': 'Avg Rest Time:',
    'completion.log_reps_prompt':
      'Great job! Now let\'s log the reps you actually completed for each set.',
    'completion.achievements_unlocked': '🎉 Achievements Unlocked!',
    'completion.target': 'Target: {{sets}} sets ✕ {{reps}} reps',
    'completion.set_reps': 'Set {{number}} - Reps completed:',
    'completion.weight_kg': 'Weight (kg):',
    'completion.weight_unit': 'Weight ({{unit}}):',
    'completion.save_log': 'Save Workout Log',

    // Workout Detail
    'workout_detail.stats_title': '📊 Statistics',
    'workout_detail.sets_completed': 'Sets Completed',
    'workout_detail.total_reps': 'Total Reps',
    'workout_detail.total_duration': 'Total Duration',
    'workout_detail.avg_rest': 'Avg Rest Time',
    'workout_detail.avg_set': 'Avg Set Time',
    'workout_detail.exercises_count': 'Exercises',
    'workout_detail.exercise_details': '💪 Exercise Details',
    'workout_detail.table_set': 'Set',
    'workout_detail.table_reps': 'Reps',
    'workout_detail.table_weight': 'Weight (kg)',
    'workout_detail.table_set_time': 'Set Time',
    'workout_detail.table_rest_time': 'Rest Time',
    'workout_detail.copy_memory': '📋 Copy to Memory',
    'workout_detail.share': '📤 Share Workout',
    'workout_detail.back_profile': '← Back to Profile',
    'workout_detail.copy_title': '🏋 **Workout: {{name}}**',
    'workout_detail.copy_date': '📅 Date: {{date}}',
    'workout_detail.copy_stats': '📊 **Statistics**',
    'workout_detail.copy_sets': '- Sets Completed: {{count}}',
    'workout_detail.copy_reps': '- Total Reps: {{count}}',
    'workout_detail.copy_duration': '- Duration: {{duration}}',
    'workout_detail.copy_avg_rest': '- Avg Rest: {{duration}}',
    'workout_detail.copy_avg_set': '- Avg Set Time: {{duration}}',
    'workout_detail.copy_exercises': '💪 **Exercises**',
    'workout_detail.copy_target': 'Target: {{sets}} sets ✕ {{reps}} reps',
    'workout_detail.copy_sets_label': 'Sets:',
    'workout_detail.copy_set_line': '- Set {{number}}: {{reps}} reps',
    'workout_detail.copy_rest': ' | Rest: {{duration}}',
    'workout_detail.copy_success': 'Workout copied to clipboard! You can paste it anywhere.',
    'workout_detail.copy_failed': 'Failed to copy workout. Please try again.',
    'workout_detail.share_copied': 'Workout copied! Share it with your trainer or friends.',

    // Settings
    'settings.units_metric': 'Metric (kg, cm)',
    'settings.units_imperial': 'Imperial (lbs, inches)',
    'settings.theme_light': 'Light',
    'settings.theme_dark': 'Dark',
    'settings.theme_system': 'System Default',
    'settings.font_small': 'Small',
    'settings.font_medium': 'Medium',
    'settings.font_large': 'Large',
    'settings.toggle_on': 'On',
    'settings.toggle_off': 'Off',

    // Profile
    'profile.exercises_count': '{{count}} exercises',
    'profile.backup_restore_desc':
      'Backup & Restore: Export your workout history and routines, or restore from a backup file.',
    'profile.storage_loading': 'Loading storage stats...',
    'profile.clear_confirm':
      'This will delete ALL your data including workouts, routines, and custom exercises. This cannot be undone!',
    'profile.clear_success': 'All data cleared ({{count}} items). Please reload the page.',
    'profile.clear_failed': 'Failed to clear data. Please try again.',
    'profile.storage_used': 'Storage Used:',
    'profile.data_items': 'Data Items: {{count}} items across {{stores}} stores',
    'profile.storage_nearly_full':
      '⚠️ Storage nearly full! Consider clearing old data or exporting a backup.',
    'profile.storage_getting_full': '⚠️ Storage getting full. Consider periodic cleanup.',
    'profile.storage_load_error': 'Could not load storage stats.',
    'profile.chart_weight': 'Weight (kg/lbs)',
    'profile.chart_reps': 'Reps per workout',

    // Routine Details
    'routine_details.weight': 'Weight',
    'routine_details.duration_min': '{{minutes}} min',
    'routine_details.muscle_alt': 'Muscle {{id}}',
    'routine_details.muscle_front': 'Muscular System Front',
    'routine_details.muscle_back': 'Muscular System Back',
    'routine_details.copy_exercise_line':
      '- {{name}}: {{sets}} sets ✕ {{reps}} reps (Rest: {{rest}}s)',
    'routine_details.copy_weight_append': ', Weight: {{weight}}kg',
    'routine_details.warmup_failed':
      'Could not generate a warm-up. Try adding exercises that target specific muscle groups.',
    'routine_details.warmup_confirm':
      'Generate a custom warm-up targeting the muscles in this routine? This will replace the current warm-up.',
    'routine_details.warmup_confirm_duration': 'Estimated duration: {{duration}} minutes',
    'routine_details.warmup_confirm_exercises': 'Exercise list: {{names}}',
    'routine_details.warmup_success': 'Warm-up generated successfully! {{duration}} minutes.',
    'routine_details.warmup_error': 'Failed to generate warm-up. Please try again.',

    // Skill Module Detail
    'skill_module_detail.title': 'Skill Module',
    'skill_module_detail.load_error': 'Unable to load skill module. Please try again later.',
    'skill_module_detail.back_modules': '← Back to Modules',
    'skill_module_detail.total_exercises': 'Total Exercises:',
    'skill_module_detail.progression': 'Progression Path',
    'skill_module_detail.progression_desc': 'Complete these exercises in order to master {{name}}',
    'skill_module_detail.exercise_fallback': 'Exercise {{id}}',
    'skill_module_detail.completed': '✅ Completed',
    'skill_module_detail.equipment_fallback': 'Equipment {{id}}',
    'skill_module_detail.difficulty_fallback': 'Difficulty {{id}}',
    'skill_module_detail.view_details': 'View Details →',
    'skill_module_detail.congrats': '🎉 Congratulations!',
    'skill_module_detail.congrats_desc':
      'You\'ve completed all exercises in the {{name}} progression. Great work on your dedication and progress!',

    // Skills Tree
    'skills_tree.basic_skills': 'Basic Skills',
    'skills_tree.progress_label': '{{percent}}% Complete ({{completed}}/{{total}} exercises)',
    'skills_tree.desc_1':
      'Visual progression path organized by prerequisite chains (left to right).',
    'skills_tree.desc_2':
      'Green = Completed, Orange = Ready to unlock (→ = next exercise), Gray = Prerequisites required, Blue = Available.',
    'skills_tree.desc_3':
      'Purple dashed lines = Module dependencies (color intensity = prerequisite module completion).',
    'skills_tree.legend': 'Legend',
    'skills_tree.legend_completed': 'Completed',
    'skills_tree.legend_unlockable': 'Ready to Unlock',
    'skills_tree.legend_prereq': 'Prerequisites Required',
    'skills_tree.legend_available': 'Available',
    'skills_tree.legend_next': 'Next Exercise',
    'skills_tree.tooltip_completed': ' - Completed',
    'skills_tree.tooltip_next': ' - Next Exercise',
    'skills_tree.view_exercise': 'View Exercise →',

    // Exercise Form
    'exercise_form.name_placeholder': 'e.g., Push-Up',
    'exercise_form.description_placeholder': 'Describe the exercise...',
    'exercise_form.skill_placeholder': 'e.g., Push-Up Variations',
    'exercise_form.select_difficulty': 'Select Difficulty...',
    'exercise_form.image_url': 'Image URL (optional)',
    'exercise_form.image_url_title': 'Enter image path or URL',
    'exercise_form.video_url': 'Video URL (optional)',
    'exercise_form.video_url_title': 'Enter video path or URL',
    'exercise_form.select_prereq': '-- Select Prerequisites --',
    'exercise_form.prereq_hint':
      'Hold Ctrl/Cmd to select multiple exercises that are prerequisites for this exercise.',
    'exercise_form.select_progressions': '-- Select Progressions --',
    'exercise_form.progression_hint':
      'Hold Ctrl/Cmd to select multiple exercises that are progressions from this one.',
    'exercise_form.form_cue_placeholder': 'e.g., Keep your core tight',
    'exercise_form.mistake_placeholder': 'e.g., Don\'t let hips sag',
    'exercise_form.remove': 'Remove',

    // Exercise Form - Toast messages (M-09 FIX)
    'exercise_form.error_loading_reference_data': 'Error loading reference data',
    'exercise_form.error_loading_exercise': 'Error loading exercise',
    'exercise_form.validation_unavailable':
      'Validation service unavailable. Please refresh and try again.',
    'exercise_form.exercise_updated': 'Exercise updated successfully!',
    'exercise_form.error_updating': 'Error updating exercise',
    'exercise_form.exercise_added': 'Exercise added successfully! (ID: {{id}})',
    'exercise_form.error_adding': 'Error adding exercise',
    'exercise_form.no_exercise_selected': 'No exercise selected for deletion',
    'exercise_form.exercise_deleted': 'Exercise deleted successfully!',
    'exercise_form.error_deleting': 'Error deleting exercise',
    'exercise_form.exercise_not_found': 'Exercise not found',
    'exercise_form.exercise_not_found_id': 'Exercise not found with ID: {{id}}',
    'exercise_form.delete_confirm': 'Delete "{{name}}"? This cannot be undone.',
    'exercise_form.with_details': '{{message}}: {{details}}',
    'exercise_form.item_placeholder': 'Enter item...',

    // Data Cache
    'data_cache.init_failed':
      'Failed to initialize data cache. Some features may not work correctly.',
    'data_cache.sync_failed': 'Failed to sync data cache. Please try again.',
    'data_cache.clear_failed': 'Failed to clear data cache.',
    'data_cache.reload_failed': 'Failed to reload data cache for locale. Please try again.',
    'toast.dismiss': 'Dismiss',

    // Image Service (M-10 FIX)
    'image_service.image_not_available': 'Image not available',
    'image_service.muscle_diagrams_not_available': 'Muscle diagrams not available',
    'image_service.diagram_not_available': 'Diagram not available',
    'image_service.video_not_supported': 'Your browser does not support the video tag.',
    'image_service.no_image': 'No Image',
    'image_service.muscle_alt': 'Muscle {{id}}',

    // Builder
    'builder.unknown_exercise': 'Unknown Exercise',
    'builder.weight_label': 'Wt:',
    'builder.exercises_count': '{{count}} exercises',
    'builder.exercise_fallback': 'Exercise {{number}}',
    'builder.remove_exercise_title': 'Remove Exercise',
    'builder.remove_confirm_text':
      'Are you sure you want to remove "{{name}}" from this routine? This will not delete the exercise itself.',
    'builder.already_in_section': '"{{name}}" is already in this section.',
    'builder.tip_more_exercises': 'Tip: Routines with at least 3 exercises are more effective.',

    // Module Admin
    'module_admin.exercise_fallback': 'Exercise {{id}}',
    'module_admin.selected_count': '({{count}} selected)',
    'module_admin.delete_module': 'Delete Module',
    'module_admin.unknown_level': 'Unknown',
    'module_admin.level_format': 'Level {{id}}',

    // Error View
    'error.default_message': 'An unexpected error occurred. Please try again.',

    // Onboarding
    'onboarding.name_title': 'Use only letters, numbers, spaces, hyphens, apostrophes, and commas',

    // Home
    'home.default_name': 'Athlete',
    'home.featured.routine_default_desc': 'A comprehensive workout routine',
    'home.featured.exercises_count': '{{count}} exercises',
    'home.recent.total_reps': '{{count}} total reps',

    // Exercises View
    'exercises.difficulty_fallback': 'Difficulty {{id}}',
    'exercises.previous_page': 'Previous page',
    'exercises.next_page': 'Next page',
    'exercises.showing_favorites': '★ Showing Favorites',
    'exercises.favorites_only': '★ Favorites Only',
    'exercises.aria_add': 'Add new exercise',
    'exercises.aria_filter': 'Filter exercises by name',
    'exercises.aria_favorites_toggle': 'Toggle favorites only view',
    'exercises.aria_open_filters': 'Open filters menu',
    'exercises.aria_pagination': 'Exercise pagination',
    'exercises.aria_page_numbers': 'Page numbers',
    'exercises.aria_close_filters': 'Close filters',
    'exercise_details.remove_favorite': 'Remove from favorites',
    'exercise_details.add_favorite': 'Add to favorites',
    'exercise_form.edit_title': 'Edit Exercise',

    // Export/Import
    'export_import.download_btn': '⬇ Download Backup',
    'export_import.no_data': 'No data to export yet. Complete some workouts first!',
    'export_import.backup_created': 'Backup created:',
    'export_import.includes': 'Includes:',
    'export_import.backup_hint': 'This file can be used to restore your data on another device.',
    'export_import.import_title': 'Import Data',
    'export_import.clear_user_data': 'Clear User Data',
    'export_import.select_file': '📁 Select Backup File',
    'export_import.note': 'Note:',
    'export_import.merge_desc':
      'Imported data will be merged with existing data. Duplicate workouts (same ID) will be skipped.',
    'export_import.clear_my_data_btn': '🗑 Clear All My Data',
    'export_import.generating': 'Generating...',
    'export_import.export_counts':
      '{{workouts}} workouts, {{routines}} routines, {{modules}} modules',
    'export_import.backup_downloaded': '✅ Backup Downloaded',
    'export_import.download_another': '⬇ Download Another Backup',
    'export_import.error_label': 'Error: ',
    'export_import.importing': 'Importing...',
    'export_import.import_complete': '✅ Import Complete!',
    'export_import.stats_workouts': 'Workouts: {{imported}} imported, {{skipped}} skipped',
    'export_import.stats_routines': 'Routines imported: {{imported}}, skipped: {{skipped}}',
    'export_import.stats_modules': 'Skill Modules imported: {{imported}}, skipped: {{skipped}}',
    'export_import.errors': 'Errors:',
    'export_import.import_failed': '❌ Import Failed:',
    'export_import.validation_errors': 'Validation Errors:',
    'export_import.clear_confirm_long':
      'Are you sure you want to delete ALL your workout history, custom routines, and skill modules? This cannot be undone.',
    'export_import.clearing': 'Clearing...',
    'export_import.data_cleared': '✅ Data Cleared!',
    'export_import.deleted_workouts': '{{count}} workouts deleted',
    'export_import.deleted_routines': '{{count}} routines deleted',
    'export_import.deleted_modules': '{{count}} skill modules deleted',

    // Notifications
    'notification.rest_complete': 'Rest Complete!',
    'notification.time_to_start': 'Time to start: {{name}}',
    'notification.workout_time': 'Scheduled Workout Time!',
    'notification.time_for': 'Time for: {{name}}',
    'notification.next_exercise': 'Next exercise',
    'notification.scheduled_workout': 'Your scheduled workout',

    // Workout Summary Sharing
    'summary.sharing.workout_complete': 'Workout Complete!',
    'summary.sharing.routine': 'Routine: {{name}}',
    'summary.sharing.date': 'Date: {{date}}',
    'summary.sharing.stats': 'Statistics',
    'summary.sharing.duration': 'Duration: {{duration}}',
    'summary.sharing.total_sets': 'Total Sets: {{count}}',
    'summary.sharing.total_reps': 'Total Reps: {{count}}',
    'summary.sharing.avg_rest': 'Avg Rest: {{duration}}',
    'summary.sharing.avg_set': 'Avg Set Time: {{duration}}',
    'summary.sharing.exercises': 'Exercises',
    'summary.sharing.exercise_name': 'Exercise: {{name}}',
    'summary.sharing.target': 'Target: {{sets}} sets ✕ {{reps}} reps',
    'summary.sharing.set_line': 'Set {{number}}: {{reps}} reps',
    'summary.sharing.rest_line': 'Rest: {{duration}}',
    'summary.sharing.weight_line': 'Weight: {{weight}}',
    'summary.sharing.reps': 'reps',
    'summary.sharing.encouragement': 'Great job! Keep pushing your limits! 💯',
    'summary.sharing.set': 'Set',

    // Workout Timer
    'workout.rest_time': 'Rest Time',
    'workout.seconds': 's',
    'workout.interval_summary': '{{work}} work / {{rest}} rest',

    // Volume formatting
    'volume.reps': 'reps',

    // Routines - Toast messages
    'routines.copy_success': 'Routine copied to clipboard!',
    'routines.copy_failed': 'Failed to copy routine to clipboard.',
    'routines.delete_confirm':
      'Are you sure you want to delete "{{name}}"? This action cannot be undone.',
    'routines.delete_success': 'Routine deleted successfully!',
    'routines.delete_failed': 'Failed to delete routine. Please try again.',
    'routines.delete_confirm_recovery':
      'Are you sure you want to delete "{{name}}"? You can recover it within 30 days from the "Recently Deleted" section below.',

    // Profile - Delete confirmations
    'profile.delete_metric_confirm': 'Delete this metric?',
    'profile.delete_workout_confirm': 'Delete this workout from history?',
    'profile.delete_workout_failed': 'Failed to delete workout',

    // Module Admin - Delete confirmations
    'module_admin.delete_success': 'Module deleted successfully!',
    'module_admin.delete_failed': 'Error deleting module: ',

    // Summary - Share messages
    'summary.no_workout_to_share': 'No workout to share.',
    'summary.copy_success': 'Workout summary copied to clipboard!',
    'summary.copy_fallback': 'Copy the workout summary below:',
    'summary.share_success': 'Workout shared successfully',

    // Skill Modules - Load error
    'skill_modules.load_failed': 'Failed to load skill modules. Using default modules.',

    // Error Boundary
    'error_boundary.workout_error': 'Workout Error',
    'error_boundary.exercise_error': 'Exercise Error',
    'error_boundary.program_error': 'Program Error',
    'error_boundary.application_error': 'Application Error',
    'error_boundary.try_again': 'Try Again',
    'error_boundary.refresh_message': 'Please refresh the page to recover.',
    'error_boundary.context': 'Context',
    'error_boundary.technical_details': 'Show technical details',
    'error_boundary.go_home': 'Go Home',
    'error_boundary.refresh_page': 'Refresh Page',
    'error_boundary.no_stack_trace': 'No stack trace',
    'error_boundary.unknown_error': 'Unknown error',
    'error_boundary.indexeddb_failed': 'IndexedDB operation failed',

    // Data Sync - Update messages
    'data_sync.updating': 'Updating exercise data...',
    'data_sync.success': 'Data updated successfully!',

    // Edit Session
    'edit_session.unsaved_changes_warning':
      'You have unsaved changes. Are you sure you want to leave?',
    'edit_session.discard_changes_warning':
      'You have unsaved changes. Are you sure you want to discard them?',

    // Install Prompt
    'install_prompt.message': 'Install Calisthenics Mastery for offline access!',
    'routines.restored': 'Routine restored successfully!',
    'profile.metrics_saved': 'Metric saved',
    'progress.every': 'Every',
    'shared_workout.anonymous': 'Anonymous',
    'shared_workout.load_error': 'Failed to load shared workout.',
    'shared_workout.malformed_data': 'The shared workout data is invalid.',
    'shared_workout.unknown_exercise': 'Unknown Exercise',
  },
  es: {
    // Header & Navigation
    'app.title': 'Dominio de Calistenia',
    'nav.home': 'Inicio',
    'nav.routines': 'Rutinas',
    'nav.exercises': 'Ejercicios',
    'nav.skills': 'Habilidades',
    'nav.progress': 'Progreso',
    'nav.profile': 'Perfil',
    'nav.settings': 'Configuración',
    'nav.back': 'Atrás',
    'nav.create': 'Crear',

    // Header ARIA labels (M-21 FIX)
    'header.logo': 'logotipo',
    'header.toggle_dark_mode': 'Cambiar modo oscuro',
    'header.dark_mode_on': 'Modo oscuro: ACTIVADO',
    'header.dark_mode_off': 'Modo oscuro: DESACTIVADO',
    'header.toggle_language': 'Cambiar idioma',
    'header.main_navigation': 'Navegación principal',

    // Theme
    'theme.light': '☀️ Claro',
    'theme.dark': '🌙 Oscuro',

    // Home View
    'home.welcome': '¡Bienvenido de nuevo, {{name}}! 👋',
    'home.subtitle': '¿Listo para desafiar hoy?',
    'home.stats.total_workouts': 'Entrenamientos',
    'home.stats.streak': 'Racha de Días',
    'home.stats.pushups': 'Flexiones Totales',
    'home.stats.achievements': 'Logros Desbloqueados',
    'home.quick_actions.title': 'Acciones Rápidas',
    'home.quick_actions.start_routine.title': 'Iniciar Rutina',
    'home.quick_actions.start_routine.desc': 'Elige entre rutinas predefinidas',
    'home.quick_actions.start_routine.aria': 'Iniciar rutina',
    'home.quick_actions.create_routine.title': 'Crear Rutina',
    'home.quick_actions.create_routine.desc': 'Construye tu entrenamiento personalizado',
    'home.quick_actions.create_routine.aria': 'Crear nueva rutina',
    'home.quick_actions.skill_tree.title': 'Árbol de Habilidades',
    'home.quick_actions.skill_tree.desc': 'Sigue tu progreso de habilidades',
    'home.quick_actions.skill_tree.aria': 'Ver árbol de habilidades',
    'home.quick_actions.browse_exercises.title': 'Explorar Ejercicios',
    'home.quick_actions.browse_exercises.desc': 'Descubre nuevos movimientos',
    'home.quick_actions.browse_exercises.aria': 'Explorar ejercicios',
    'home.featured.title': 'Rutinas Destacadas',
    'home.featured.start': 'Iniciar Ahora',
    'home.featured.desc': 'Una rutina de entrenamiento completa diseñada para todos los niveles.',
    'home.recent.title': 'Actividad Reciente',
    'home.no_workouts':
      'Aún no has completado entrenamientos. ¡Inicia tu primer entrenamiento para ver la actividad aquí!',
    'home.no_workouts.cta': 'Iniciar Entrenamiento',
    'home.quote': '"El único mal entrenamiento es el que no ocurrió."',
    'home.quote_author': '- Desconocido',

    // Onboarding
    'onboarding.title': 'Bienvenido a Dominio de Calistenia',
    'onboarding.subtitle': 'Personalicemos tu experiencia',
    'onboarding.name_placeholder': 'Ingresa tu nombre',
    'onboarding.skip': 'Omitir',
    'onboarding.get_started': 'Comenzar',

    // Exercises View
    'exercises.title': 'Biblioteca de Ejercicios',
    'exercises.search_placeholder': 'Buscar ejercicios...',
    'exercises.filter_category': 'Categoría',
    'exercises.filter_difficulty': 'Dificultad',
    'exercises.filter_equipment': 'Equipo',
    'exercises.all': 'Todos',
    'exercises.beginner': 'Principiante',
    'exercises.intermediate': 'Intermedio',
    'exercises.advanced': 'Avanzado',
    'exercises.no_results': 'No se encontraron ejercicios.',
    'exercises.add': 'Añadir Ejercicio',
    'exercises.search': 'Buscar ejercicios...',
    'exercises.filter': 'Filtros',
    'exercises.no_found': 'No se encontraron ejercicios',
    'exercises.try_adjusting':
      'Intenta ajustar tus filtros o limpiarlos para ver todos los ejercicios.',
    'exercises.no_match': 'No hay ejercicios que coincidan con tus criterios actuales.',
    'exercises.clear_filters': 'Limpiar Filtros',
    'exercises.delete': 'Eliminar',
    'exercises.filter_title': 'Filtrar Ejercicios',
    'exercises.filter_categories': 'Categorías',
    'exercises.filter_muscles': 'Grupos Musculares',
    'exercises.apply_filters': 'Aplicar Filtros',

    // Exercise Details
    'exercise.details.title': 'Detalles del Ejercicio',
    'exercise.details.description': 'Descripción',
    'exercise.details.muscles': 'Músculos',
    'exercise.details.secondary_muscles': 'Músculos Secundarios',
    'exercise.details.difficulty': 'Dificultad',
    'exercise.details.equipment': 'Equipo',
    'exercise.details.category': 'Categoría',
    'exercise.details.form_cues': 'Indicaciones de Forma',
    'exercise.details.common_mistakes': 'Errores Comunes',
    'exercise.details.prerequisites': 'Prerrequisitos',
    'exercise.details.progressions': 'Progresiones',
    'exercise.details.back': 'Volver a Ejercicios',
    'exercise.details.favorite': 'Favorito',
    'exercise.details.favorited': 'En Favoritos',
    'exercise.details.add_to_routine': 'Agregar a Rutina',

    // Routines View
    'routines.title': 'Rutinas de Entrenamiento',
    'routines.heading': 'Rutinas',
    'routines.recently_deleted': 'Eliminados Recientemente ({{count}})',
    'routines.recently_deleted_desc':
      'Las rutinas se conservan durante 30 días y se pueden restaurar. Después, se eliminan permanentemente.',
    'routines.edit_aria': 'Editar rutina',
    'routines.delete_aria': 'Eliminar rutina',
    'routines.warmup': 'Calentamiento',
    'routines.exercises': 'Ejercicios',
    'routines.cooldown': 'Enfriamiento',
    'routines.unknown': 'Desconocido',
    'routines.sets': 'series',
    'routines.reps': 'repeticiones',
    'routines.rest': 'Descanso',
    'routines.restore': 'Restaurar',
    'routines.delete_forever_btn': 'Eliminar Permanentemente',
    'routines.this_routine': 'esta rutina',
    'routines.restore_confirm': '¿Restaurar la rutina "{{name}}"?',
    'routines.permanent_delete_confirm':
      '¿Eliminar permanentemente "{{name}}"? Esta acción no se puede deshacer.',
    'routines.restore_failed': 'Error al restaurar la rutina',
    'routines.permanently_deleted': 'Rutina eliminada permanentemente',
    'routines.permanent_delete_failed': 'Error al eliminar la rutina',
    'routines.delete_forever': 'Eliminar Permanentemente',
    'routines.my_routines': 'Mis Rutinas',
    'routines.custom': 'Rutinas Personalizadas',
    'routines.no_routines': 'Aún no hay rutinas. ¡Crea tu primera!',
    'routines.create': 'Crear Nueva Rutina',
    'routines.start': 'Iniciar Ahora',

    // Routine Details
    'routine_details.title': 'Detalles de la Rutina',
    'routine_details.warmup': 'Calentamiento',
    'routine_details.main': 'Ejercicios Principales',
    'routine_details.cooldown': 'Vuelta a la Calma',
    'routine_details.duration': 'Duración',
    'routine_details.exercises': 'Ejercicios',
    'routine_details.sets': 'Series',
    'routine_details.reps': 'Reps',
    'routine_details.rest': 'Descanso',
    'routine_details.start': 'Iniciar Entrenamiento',
    'routine_details.back': 'Volver a Rutinas',
    'routine_details.sections': 'Secciones',
    'routine_details.no_sections': 'No hay secciones definidas para esta rutina.',

    // Active Workout
    'active_workout.title': 'Entrenamiento Activo',
    'active_workout.warmup': 'Calentamiento',
    'active_workout.main': 'Principal',
    'active_workout.cooldown': 'Vuelta a la Calma',
    'active_workout.set': 'Serie',
    'active_workout.of': 'de',
    'active_workout.complete_set': 'Completar Serie',
    'active_workout.skip_exercise': 'Saltar Ejercicio',
    'active_workout.finish': 'Terminar Entrenamiento',
    'active_workout.timer': 'Temporizador',
    'active_workout.rest': 'Descanso',
    'active_workout.hiit': 'HIIT',
    'active_workout.exercise': 'Ejercicio',
    'active_workout.progress': 'Progreso',
    'active_workout.next_set': 'Siguiente Serie',
    'active_workout.adjust': 'Ajustar',
    'active_workout.swap_exercise': 'Cambiar Ejercicio',
    'active_workout.no_active_workout': 'Sin entrenamiento activo.',
    'active_workout.exercise_data_not_found': 'Datos de ejercicio no encontrados.',
    'active_workout.exercise_not_found': 'Ejercicio no encontrado.',
    'active_workout.confirm_leave':
      'Tienes un entrenamiento activo en progreso. ¿Estás seguro de que quieres salir?',

    // Modales de Entrenamiento
    'workout_modal.current_sets': 'Series actuales: {{count}}',
    'workout_modal.no_change_reps': '(Sin cambios en las repeticiones)',
    'workout_modal.select_replacement': 'Selecciona un ejercicio de reemplazo:',
    'workout_modal.select_exercise': '-- Seleccionar Ejercicio --',
    'workout_modal.suggestions_title': '⭐ Sugerencias basadas en los mismos grupos musculares:',
    'workout_modal.suggestions_hint':
      '⭐ Los ejercicios marcados trabajan los mismos grupos musculares que tu ejercicio actual',
    'toast.work_time': '¡Tiempo de trabajo!',
    'toast.rest_time': '¡Descanso!',

    // Exercise suggestion reasons
    'suggestion.reason.same_difficulty': 'Mismo nivel de dificultad',
    'suggestion.reason.slightly_easier': 'Alternativa ligeramente más fácil',
    'suggestion.reason.slightly_harder': 'Alternativa ligeramente más difícil',
    'suggestion.reason.much_easier': 'Alternativa mucho más fácil',
    'suggestion.reason.much_harder': 'Alternativa mucho más difícil',
    'suggestion.reason.alternative_difficulty': 'Dificultad alternativa',
    'suggestion.reason.muscles': 'trabaja {{count}} grupo(s) muscular(es) igual(es)',

    // Workout Completion
    'completion.title': '¡Entrenamiento Completado! 🎉',
    'completion.congrats': '¡Excelente trabajo, {{name}}!',
    'completion.duration': 'Duración',
    'completion.exercises': 'Ejercicios Completados',
    'completion.total_reps': 'Reps Totales',
    'completion.rate': 'Califica este entrenamiento',
    'completion.rate_beginner': 'Muy Fácil',
    'completion.rate_just_right': 'Justo',
    'completion.rate_advanced': 'Muy Difícil',
    'completion.save': 'Guardar Entrenamiento',
    'completion.home': 'Volver al Inicio',
    'completion.skip': 'Saltar Registro',

    // Workout Summary
    'summary.title': 'Resumen del Entrenamiento',
    'summary.back': 'Volver al Inicio',
    'summary.date': 'Fecha',
    'summary.duration': 'Duración',
    'summary.exercises': 'Ejercicios',
    'summary.rating': 'Calificación',
    'summary.no_data': 'No hay datos de entrenamiento disponibles.',
    'workout_detail.not_found': 'Entrenamiento no encontrado.',
    // Skill Modules
    'skills.title': 'Módulos de Habilidades',
    'skills.browse': 'Explorar todos los módulos de habilidades',
    'skills.exercises': 'ejercicios',
    'skills.prerequisites': 'Prerrequisitos',
    'skills.complete': 'Completado',
    'skills.in_progress': 'En Progreso',
    'skills.locked': 'Bloqueado',
    'skills.back': 'Volver a Habilidades',

    // Skills Tree
    'skills_tree.title': 'Árbol de Habilidades',
    'skills_tree.zoom_in': 'Acercar',
    'skills_tree.zoom_out': 'Alejar',
    'skills_tree.reset_view': 'Restablecer vista',
    'skills_tree.undefined': 'Indefinido',
    'skills_tree.load_error': 'No se pudieron cargar los ejercicios. Intenta de nuevo más tarde.',
    'skills_tree.exercise_progression': 'Árbol de Progresión de Ejercicios',
    'skills_tree.back': 'Volver a Habilidades',
    'skills_tree.module': 'Módulo',
    'skills_tree.exercise': 'Ejercicio',
    'skills_tree.all_categories': 'Todas las Categorías',
    'skills_tree.all_difficulties': 'Todas las Dificultades',

    // Progress & Analytics
    'progress.not_enough_data': 'No hay suficientes datos',
    'progress.progression_reason':
      'Estás promediando {{reps}} repeticiones. ¡Considera aumentar el peso!',
    'progress.keep_training': 'Continúa entrenando con el peso actual',
    'progress.title': 'Progreso y Análisis',
    'progress.total_workouts': 'Entrenamientos Totales',
    'progress.current_streak': 'Racha Actual',
    'progress.upcoming': 'Programados',
    'progress.completion_rate': 'Completados',
    'progress.weekly_volume': 'Volumen Semanal',
    'progress.exercise_prs': 'Récords de Ejercicios',
    'progress.muscle_balance': 'Equilibrio Muscular',
    'progress.duration_trends': 'Tendencias de Duración',
    'progress.schedules': 'Programación',
    'progress.schedule_workout': 'Programar Entrenamiento',
    'progress.recurring': 'Recurrente',
    'progress.top_prs': 'Récords Personales Principales',
    'progress.muscle_details': 'Detalles de Grupos Musculares',
    'progress.upcoming_workouts': 'Entrenamientos Programados',
    'progress.recurring_workouts': 'Entrenamientos Recurrentes',
    'progress.day_of_week': [
      'Domingo',
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
    ],
    'progress.scheduled_success': '¡Entrenamiento programado exitosamente!',
    'progress.duration_stats': 'Estadísticas de Duración',
    'progress.avg_duration': 'Duración Promedio',
    'progress.max_duration': 'Entrenamiento Más Largo',
    'progress.min_duration': 'Entrenamiento Más Corto',

    // Progress chart labels (M-06 FIX)
    'progress.chart.weekly_volume.title': 'Volumen Semanal',
    'progress.chart.weekly_volume.label': 'Semana del {{week}}',
    'progress.chart.weekly_volume.dataset': 'Volumen Total (kg)',
    'progress.chart.exercise_pr.title': 'Récords de Ejercicios (1RM)',
    'progress.chart.exercise_pr.dataset': '1RM Estimado (kg)',
    'progress.chart.muscle_balance.title': 'Equilibrio de Grupos Musculares',
    'progress.chart.duration_trends.title': 'Tendencias de Duración de Entrenamiento',
    'progress.chart.duration_trends.dataset': 'Duración (minutos)',
    'progress.chart.exercise_progression.title': 'Progresión: {{name}}',
    'progress.chart.exercise_progression.error':
      'Se requiere exerciseId para la progresión de ejercicios',
    'progress.chart.exercise_progression.weight': 'Peso (kg)',
    'progress.chart.exercise_progression.volume': 'Volumen (kg)',
    'progress.chart.unknown_type': 'Tipo de gráfico desconocido',
    'progress.unknown_exercise': 'Ejercicio Desconocido',
    'progress.workouts_with_weight': 'entrenamientos con peso',
    'progress.max_weight': 'Peso máximo',
    'progress.total_volume': 'Volumen total',

    // Profile
    'profile.title': 'Perfil',
    'profile.data_management': 'Gestión de Datos',
    'profile.delete_workout_aria': 'Eliminar entrenamiento',
    'profile.data_management_desc':
      'Copia de Seguridad y Restauración: Exporta tu historial de entrenamientos y rutinas, o restaura desde un archivo de respaldo.',
    'profile.export_import': '📤 Exportar / Importar Datos',
    'profile.notifications': 'Notificaciones',
    'profile.notifications_desc':
      'Recibe recordatorios para tiempos de descanso, rachas de entrenamientos y entrenamientos programados.',
    'profile.enable_notifications': 'Habilitar Notificaciones',
    'profile.name': 'Nombre',
    'profile.level': 'Nivel',
    'profile.storage_usage': 'Uso de Almacenamiento',
    'profile.clear_data': 'Borrar Todos los Datos',
    'profile.body_metrics': 'Métricas Corporales',
    'profile.weight': 'Peso (kg/lbs):',
    'profile.weight_placeholder': 'ej., 70',
    'profile.body_fat': 'Grasa Corporal (%)',
    'profile.body_fat_placeholder': 'ej., 15',
    'profile.add_metric': 'Agregar Métrica',
    'profile.metrics_date': 'Fecha',
    'profile.metrics_weight': 'Peso',
    'profile.metrics_body_fat': 'Grasa Corporal',
    'profile.metrics_action': 'Acción',
    'profile.metrics_delete': 'Eliminar',
    'profile.no_metrics': 'Aún no hay métricas registradas.',
    'profile.achievements': 'Logros',
    'profile.potential_achievements': 'Logros Potenciales',
    'profile.no_achievements':
      'Aún no has desbloqueado logros. ¡Completa entrenamientos para ganarlos!',
    'profile.no_potential': 'Aún no hay logros desbloqueados.',
    'profile.workout_history': 'Historial de Entrenamientos',
    'profile.no_workouts': 'Aún no has completado entrenamientos.',
    'profile.back_to_home': 'Volver al Inicio',
    'profile.weight_validation': 'Por favor ingresa un peso válido.',
    'profile.body_fat_validation': 'Por favor ingresa un porcentaje válido de grasa corporal.',
    'profile.body_fat_range': 'El porcentaje de grasa corporal debe estar entre 0 y 100',
    // Validation messages
    'validation.name_required': 'El nombre del ejercicio es obligatorio',
    'validation.name_min': 'El nombre del ejercicio debe tener al menos 2 caracteres',
    'validation.name_max': 'El nombre del ejercicio no debe exceder {{max}} caracteres',
    'validation.invalid_chars': 'Se detectaron caracteres no válidos',
    'validation.description_max': 'La descripción no debe exceder {{max}} caracteres',
    'validation.url_invalid': 'Ingresa una URL válida o una ruta relativa',
    'validation.skill_required': 'La categoría de habilidad es obligatoria',
    'validation.number_invalid': 'Debe ser un número válido',
    'validation.number_negative': 'No puede ser negativo',
    'validation.number_max': 'Valor demasiado grande (máximo {{max}})',
    'validation.required': 'Este campo es obligatorio',
    'validation.min_value': 'El valor mínimo es {{min}}',
    'validation.max_value': 'El valor máximo es {{max}}',
    'validation.min_length': 'La longitud mínima es {{min}}',
    'validation.max_length': 'La longitud máxima es {{max}}',
    'profile.weight_performance_correlation': 'Peso vs Rendimiento',
    'profile.weight_performance_desc':
      'La línea verde muestra tu peso con el tiempo. Las barras azules muestran el total de repeticiones completadas en entrenamientos del mismo día.',

    // Builder
    'builder.title': 'Crear Rutina',
    'builder.name': 'Nombre de la Rutina',
    'builder.name_placeholder': 'Mi Entrenamiento',
    'builder.description': 'Descripción',
    'builder.description_placeholder': '¿Qué apunta esta rutina?',
    'builder.difficulty': 'Dificultad',
    'builder.duration': 'Duración',
    'builder.duration_placeholder': 'ej., 30 min',
    'builder.category': 'Categoría',
    'builder.add_exercise': 'Agregar Ejercicio',
    'builder.remove': 'Eliminar',
    'builder.save': 'Guardar Rutina',
    'builder.back': 'Volver a Rutinas',
    'builder.sets': 'Series',
    'builder.reps': 'Reps',
    'builder.rest': 'Descanso (seg)',
    'builder.no_exercises': 'No se agregaron ejercicios aún.',
    'builder.search_placeholder': 'Buscar ejercicios...',
    'builder.section_name': 'Nombre de Sección',
    'builder.section_placeholder': 'ej., Calentamiento',
    'builder.add_section': 'Agregar Sección',
    'builder.delete_section': 'Eliminar Sección',

    // Export/Import
    'export_import.title': 'Exportar / Importar Datos',
    'export_import.export_desc':
      'Descarga todos tus datos de entrenamiento como un archivo de respaldo JSON.',
    'export_import.export_btn': '📤 Exportar Datos',
    'export_import.import_desc': 'Sube un archivo de respaldo para restaurar o fusionar tus datos.',
    'export_import.import_btn': '📥 Importar Datos',
    'export_import.clear_desc':
      'Elimina permanentemente todos los datos almacenados incluyendo historial de entrenamientos, rutinas y configuraciones.',
    'export_import.clear_btn': '🗑️ Borrar Todos los Datos',
    'export_import.clear_confirm': '¿Estás seguro? Esto no se puede deshacer.',
    'export_import.back': 'Volver al Perfil',
    'export_import.export_success': '¡Datos exportados exitosamente!',
    'export_import.import_success': '¡Datos importados exitosamente!',
    'export_import.clear_success': 'Todos los datos borrados.',
    'export_import.validation_error': 'Formato de archivo de respaldo no válido.',
    'export_import.merge': 'Fusionar con datos existentes',

    // Error View
    'error.title': 'Algo salió mal',
    'error.message': 'Ocurrió un error al cargar esta página.',
    'error.page_not_found': 'Página no encontrada. La ruta solicitada no existe.',
    'error.load_failed': 'No se pudo cargar {{item}}. Comprueba tu conexión.',
    'error.load_exercises_failed': 'No se pudieron cargar los ejercicios. Comprueba tu conexión.',
    'error.load_routines_failed': 'No se pudieron cargar las rutinas. Comprueba tu conexión.',
    'error.load_categories_failed': 'No se pudieron cargar las categorías. Comprueba tu conexión.',
    'error.load_muscles_failed': 'No se pudieron cargar los músculos. Comprueba tu conexión.',
    'error.load_equipment_failed': 'No se pudo cargar el equipo. Comprueba tu conexión.',
    'error.load_difficulties_failed':
      'No se pudieron cargar las dificultades. Comprueba tu conexión.',
    'error.load_modules_failed':
      'No se pudieron cargar los módulos de habilidades. Comprueba tu conexión.',
    'error.save_failed': 'Error al guardar. Inténtalo de nuevo.',
    'error.delete_failed': 'Error al eliminar. Inténtalo de nuevo.',
    'error.update_failed': 'Error al actualizar. Inténtalo de nuevo.',
    'error.create_failed': 'Error al crear. Inténtalo de nuevo.',
    'error.restore_failed': 'Error al restaurar. Inténtalo de nuevo.',
    'error.permanent_delete_failed': 'Error al eliminar permanentemente. Inténtalo de nuevo.',
    'error.back': 'Volver al Inicio',
    'error.go_home': 'Ir al Inicio',

    // Toast messages
    'toast.exercise_added': 'Ejercicio agregado a la rutina',
    'toast.exercise_removed': 'Ejercicio eliminado de la rutina',
    'toast.routine_saved': '¡Rutina guardada!',
    'toast.routine_deleted': 'Rutina eliminada.',
    'toast.undo': 'Deshacer',
    'toast.set_completed': '¡Serie completada!',
    'toast.workout_saved': '¡Entrenamiento guardado!',
    'toast.workout_save_error':
      'Error al guardar el entrenamiento. Tus datos pueden no estar respaldados.',
    'toast.module_saved': '¡Módulo guardado!',
    'toast.module_deleted': 'Módulo eliminado.',
    'toast.exercise_favorite': 'Favorito alternado',

    // Undo Service
    'undo_service.exercise': 'Ejercicio',
    'undo_service.module': 'Módulo',
    'undo_service.routine': 'Rutina',
    'undo_service.body_metric': 'Métrica Corporal',
    'undo_service.workout': 'Entrenamiento',
    'undo_service.item': 'Elemento',
    'undo_service.deleted': 'eliminado',
    'undo_service.undo': 'Deshacer',
    'undo_service.restore_failed': 'Restauración fallida - el elemento puede existir ya',
    'undo_service.restore_error': 'Error al restaurar el elemento',

    // Common / shared
    'common.loading': 'Cargando...',
    'common.cancel': 'Cancelar',
    'common.save': 'Guardar',
    'common.delete': 'Eliminar',
    'common.edit': 'Editar',
    'common.create': 'Crear',
    'common.restore': 'Restaurar',
    'common.confirm': 'Confirmar',
    'common.search': 'Buscar',
    'common.none': 'Ninguno',
    'common.error': 'Error',
    'common.success': 'Éxito',
    'common.warning': 'Advertencia',
    'common.info': 'Información',
    'common.clear': 'Limpiar',
    'common.view': 'Ver',
    'common.start': 'Iniciar',
    'common.add': 'Agregar',
    'common.remove': 'Quitar',
    'common.back': 'Atrás',
    'common.select_routine': 'Seleccionar Rutina',
    'common.schedule': 'Programación',
    'common.close': 'Cerrar',
    'common.select_date': 'Por favor seleccione una fecha',
    'state.storage_full':
      'El almacenamiento local está lleno. Tus cambios recientes se guardaron en la base de datos de la app; exporta una copia de seguridad para liberar espacio.',
    'database.update_blocked':
      'La actualización de la base de datos está bloqueada por otra pestaña. Cierra las otras pestañas de la app e inténtalo de nuevo.',
    'database.version_changed':
      'La base de datos de la app se actualizó en otra pestaña. Recarga para continuar.',

    // Workout workflow
    'workflow.confirm_finish': '¿Estás seguro de que quieres terminar este entrenamiento?',
    'workflow.confirm_skip': '¿Saltar este ejercicio?',

    // Module Admin
    'module_admin.title_create': 'Crear Módulo',
    'module_admin.title_edit': 'Editar Módulo',
    'module_admin.name': 'Nombre del Módulo',
    'module_admin.name_placeholder': 'ej., Progresión de Flexiones',
    'module_admin.description': 'Descripción',
    'module_admin.description_placeholder': 'Describe este módulo...',
    'module_admin.exercises': 'Ejercicios',
    'module_admin.add_exercise': 'Agregar Ejercicio',
    'module_admin.remove': 'Eliminar',
    'module_admin.save': 'Guardar Módulo',
    'module_admin.back': 'Atrás',
    'module_admin.no_exercises': 'No se agregaron ejercicios.',
    'module_admin.not_found': 'Módulo no encontrado. Redirigiendo a la lista.',
    'module_admin.load_error': 'Error al cargar el módulo: ',
    'module_admin.no_exercises_desc':
      'No se seleccionaron ejercicios. Usa el filtro para encontrar y seleccionar ejercicios.',
    'module_admin.enter_name': 'Por favor ingresa un nombre para el módulo.',
    'module_admin.select_exercise': 'Por favor selecciona al menos un ejercicio para este módulo.',
    'module_admin.updated': '¡Módulo actualizado exitosamente!',
    'module_admin.update_error': 'Error al actualizar el módulo: ',
    'module_admin.created': '¡Módulo creado exitosamente!',
    'module_admin.create_error': 'Error al crear el módulo: ',
    'module_admin.unknown_difficulty': 'Dificultad desconocida',
    'module_admin.basic_info': 'Información Básica',
    'module_admin.difficulty': 'Dificultad',
    'module_admin.category': 'Categoría',
    'module_admin.select_category': 'Seleccionar categoría...',
    'module_admin.delete_action': '? Esta acción no se puede deshacer.',
    'module_admin.delete_error': 'Error al eliminar el módulo: ',
    'module_admin.deleted': 'Módulo eliminado exitosamente',
    // Shared Workout
    'shared_workout.title': 'Entrenamiento Compartido',
    'shared_workout.not_found': 'Entrenamiento No Encontrado',
    'shared_workout.not_found_desc':
      'El entrenamiento compartido que buscas no existe o ha sido eliminado.',
    'shared_workout.back': 'Volver al Inicio',
    'shared_workout.shared_on': 'Compartido el',
    'shared_workout.comments': 'Comentarios',
    'shared_workout.no_comments': 'Aún no hay comentarios. ¡Sé el primero en comentar!',
    'shared_workout.your_name': 'Tu nombre',
    'shared_workout.write_comment': 'Escribe un comentario...',
    'shared_workout.post_comment': 'Publicar Comentario',
    'shared_workout.not_logged': 'No registrado',
    'shared_workout.enter_name_comment': 'Por favor ingresa un nombre y comentario.',
    'shared_workout.comment_save_error': 'Error al guardar el comentario.',
    'shared_workout.target': 'Objetivo:',
    'shared_workout.completed': 'Completado:',
    'shared_workout.sets_reps': '{{sets}} series ✕ {{reps}} repeticiones',
    'shared_workout.reps_per_set': '{{reps}} repeticiones por serie',

    // Routine Details
    'routine_details.edit': 'Editar Rutina',
    'routine_details.copy': '📋 Copiar Rutina',
    'routine_details.generate_warmup': '🔄 Calentamiento Auto',
    'routine_details.delete': 'Eliminar Rutina',
    'routine_details.target_muscles': 'Músculos Objetivo',
    'routine_details.exercises_section': 'Ejercicios',
    'routine_details.unknown_exercise': 'Ejercicio Desconocido (ID: ',
    'routine_details.routine_copy_clipboard': '¡Rutina copiada al portapapeles!',
    'routine_details.routine_copy_failed': 'Falló copiar rutina al portapapeles.',
    'routine_details.delete_confirm': '¿Estás seguro de que quieres eliminar ',
    'routine_details.delete_action': 'Esta acción no se puede deshacer.',
    'routine_details.delete_success': '¡Rutina eliminada con éxito!',
    'routine_details.delete_error': 'Error al eliminar rutina: ',

    // Admin
    'admin.title': 'Administración de Módulos',
    'admin.create': 'Crear Módulo',

    // Builder
    'builder.back_routines': 'Volver a Rutinas',
    'builder.back_modules': 'Volver a Módulos',
    'builder.create_new': 'Crear Nueva Rutina',
    'builder.edit_routine': 'Editar Rutina',
    'builder.edit_module': 'Editar Módulo',
    'builder.routine_name': 'Nombre de la Rutina',
    'builder.module_name': 'Nombre del Módulo',
    'builder.enter_name': 'Ingresa nombre...',
    'builder.routine_details': 'Detalles de la Rutina',
    'builder.module_details': 'Detalles del Módulo',
    'builder.select_category': 'Seleccionar Categoría...',
    'builder.select_difficulty': 'Seleccionar Dificultad...',
    'builder.duration_minutes': 'Duración (minutos)',
    'builder.selected_exercises': 'Ejercicios Seleccionados (arrastrar para reordenar)',
    'builder.no_exercises_selected': 'No se han seleccionado ejercicios aún',
    'builder.select_exercises_desc':
      'Selecciona ejercicios de la lista de abajo para construir tu rutina o módulo.',
    'builder.available_exercises': 'Ejercicios Disponibles',
    'builder.no_exercises_available': 'No hay ejercicios disponibles',
    'builder.search_available': 'Buscar ejercicios disponibles...',
    'builder.create_routine_btn': 'Crear Rutina',
    'builder.update_routine_btn': 'Actualizar Rutina',
    'builder.save_module_btn': 'Guardar Módulo',
    'builder.no_exercises_selected_yet': 'No se han seleccionado ejercicios aún.',
    'builder.remove_confirm': '¿Estás seguro de que quieres eliminar ',
    'builder.remove_from_routine': ' de esta rutina? Esto no eliminará el ejercicio.',
    'builder.enter_name_error': 'Por favor ingresa un nombre.',
    'builder.select_exercise_error': 'Por favor selecciona al menos un ejercicio.',
    'builder.enter_description_error': 'Por favor ingresa una descripción para la rutina.',
    'builder.module_updated': '¡Módulo actualizado exitosamente!',
    'builder.module_created': '¡Nuevo módulo creado exitosamente!',
    'builder.routine_created': '¡Nueva rutina creada y guardada exitosamente!',
    'builder.routine_error': 'Error al crear la rutina: ',
    'builder.routine_not_found': '¡Rutina no encontrada!',
    'builder.routine_updated': '¡Rutina actualizada y guardada exitosamente!',
    'builder.routine_update_error': 'Error al actualizar la rutina: ',
    'builder.save_error': 'Error al guardar el módulo: ',
    'builder.unsaved_changes_confirm':
      'Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?',

    // Export/Import
    'export_import.header': 'Exportar e Importar',

    // Exercise Details
    'exercise_details.no_description': 'No hay descripción disponible.',
    'exercise_details.none_specified': 'Ninguno especificado',
    'exercise_details.not_found': 'Ejercicio no encontrado.',
    'exercise_details.exercise_information': 'Información del Ejercicio',
    'exercise_details.progression_chain': 'Cadena de Progresión',
    'exercise_details.performance_history': 'Historial de Rendimiento',
    'exercise_details.muscle_engagement': 'Activación Muscular',
    'exercise_details.front_view': 'Vista Frontal',
    'exercise_details.back_view': 'Vista Posterior',
    'exercise_details.skill_level': 'Nivel de Habilidad: ',
    'exercise_details.equipment_label': 'Equipo: ',
    'exercise_details.categories_label': 'Categorías: ',
    'exercise_details.muscles_targeted': 'Músculos Objetivo: ',
    'exercise_details.form_cues_label': 'Indicaciones de Forma: ',
    'exercise_details.common_mistakes_label': 'Errores Comunes a Evitar: ',
    'exercise_details.prerequisites_label': 'Prerrequisitos: ',
    'exercise_details.progressions_label': 'Progresiones (Siguientes Pasos): ',
    'exercise_details.date_label': 'Fecha: ',
    'exercise_details.reps_label': 'Repeticiones Totales: ',
    'exercise_details.no_form_cues': 'No se proporcionaron indicaciones de forma',
    'exercise_details.no_common_mistakes': 'No se registraron errores comunes',
    'exercise_details.no_data': 'Sin datos',
    'exercise_details.prereq_none': 'Ninguno - este es un ejercicio inicial',
    'exercise_details.progression_none': 'Ninguno - ¡has dominado este ejercicio!',
    'exercise_details.image': 'imagen',
    'exercise_details.favorite': 'Favorito',
    'exercise_details.muscular_system_front': 'Sistema Muscular Frontal',
    'exercise_details.muscular_system_back': 'Sistema Muscular Posterior',

    // Workout Completion
    'completion.unknown_exercise': 'Ejercicio Desconocido',
    'completion.unknown': 'Desconocido',

    // Workout Summary
    'summary.custom_workout': 'Entrenamiento Personalizado',

    // Skill Module Detail
    'skill_module_detail.no_description': 'No hay descripción disponible.',
    'skill_module_detail.category': 'Categoría',
    'skill_module_detail.difficulty': 'Dificultad',
    'skill_module_detail.na': 'N/A',
    'skill_module_detail.mixed': 'mezclado',

    // Skill Modules
    'skill_modules.uncategorized': 'Sin Categoría',
    'skill_modules.load_error': 'Error al cargar los módulos.',

    // Onboarding
    'onboarding.name_validation': 'Por favor ingresa tu nombre.',
    'onboarding.welcome': 'Bienvenido a Dominio de Calistenia',
    'onboarding.fitness_level': 'Nivel de Aptitud',
    'onboarding.name_label': 'Tu Nombre',

    // Data labels (dynamic)
    'data.pushup': 'Flexión',
    'data.dip': 'Fondo',
    'data.handstand': 'Pancada',
    'data.pullup': 'Dominada',
    'data.core': 'Core',
    'data.planche': 'Planche',
    'data.front_lever': 'Palanca Frontal',

    // Install Banner
    'install_banner.title': 'Instalar App',
    'install_banner.description': '¡Obtén acceso sin conexión y una mejor experiencia!',
    'install_banner.install': 'Instalar',
    'install_banner.later': 'Más tarde',
    // Update Banner
    'update_banner.title': 'Actualización Disponible',
    'update_banner.description':
      'Una nueva versión está lista. Recarga para obtener las últimas características y mejoras.',
    'update_banner.reload': 'Recargar',
    'update_banner.later': 'Más tarde',

    // Upgrade prompt (SW update)
    'sw_update.message': 'Una nueva versión de la app está disponible. ¿Quieres actualizar?',
    'sw_update.yes': 'Actualizar',
    'sw_update.no': 'Ahora no',

    // Routine builder types
    'routine_type.push': 'Empuje',
    'routine_type.pull': 'Tracción',
    'routine_type.core': 'Core',
    'routine_type.legs': 'Piernas',
    'routine_type.cardio': 'Cardio',
    'routine_type.full_body': 'Cuerpo Completo',
    'routine_type.custom': 'Personalizado',

    // Difficulty labels
    'difficulty.beginner': 'Principiante',
    'difficulty.intermediate': 'Intermedio',
    'difficulty.advanced': 'Avanzado',

    // Settings
    'settings.title': 'Configuración',
    'settings.units': 'Unidades',
    'settings.unit_system': 'Sistema de Unidades',
    'settings.notifications': 'Notificaciones',
    'settings.enable_notifications': 'Habilitar Notificaciones',
    'settings.workout_reminders': 'Recordatorios de Entrenamiento',
    'settings.achievement_notifications': 'Notificaciones de Logros',
    'settings.appearance': 'Apariencia',
    'settings.theme': 'Tema',
    'settings.font_size': 'Tamaño de Fuente',
    'settings.voice_cues': 'Indicadores de Voz',
    'settings.enable_voice_cues': 'Habilitar Indicadores de Voz',
    'settings.timer_feedback': 'Retroalimentación del Temporizador',
    'settings.timer_feedback_desc':
      'Controla todas las modalidades de retroalimentación del temporizador (sonido, vibración, visual)',
    'settings.enable_timer_feedback': 'Habilitar Toda la Retroalimentación del Temporizador',
    'settings.timer_sound': 'Sonido del Temporizador de Descanso',
    'settings.timer_vibration': 'Vibración del Temporizador de Descanso',
    'settings.data_management': 'Gestión de Datos',
    'settings.export_data': 'Exportar Datos',
    'settings.import_data': 'Importar Datos',
    'settings.clear_data': 'Borrar Todos los Datos',
    'settings.about': 'Acerca de',
    'settings.app_version': 'Versión',
    'settings.app_description':
      'Calisthenics Mastery - Tu entrenador personal para ejercicios de calistenia',
    'settings.units_updated': 'Unidades actualizadas',
    'settings.theme_updated': 'Tema actualizado',
    'settings.font_size_updated': 'Tamaño de fuente actualizado',
    'settings.data_exported': '¡Datos exportados con éxito!',
    'settings.confirm_import': 'Esto reemplazará tus datos actuales. ¿Continuar?',
    'settings.data_imported': '¡Datos importados con éxito! Por favor actualiza la página.',
    'settings.refresh_prompt':
      'Por favor actualiza la página para aplicar los cambios. ¿Actualizar ahora?',
    'settings.import_error': 'Error al importar datos: ',
    'settings.confirm_clear':
      '¿Estás seguro de que quieres borrar todos tus datos? ¡Esto no se puede deshacer!',
    'settings.data_cleared': 'Todos los datos borrados. Por favor actualiza la página.',

    // Progress - Weight Progression
    'progress.weight_progress': 'Progreso de Peso',
    'progress.weight_progress_exercises': 'Progreso de Peso por Ejercicio',
    'progress.weight_progress.description':
      'Rastreza tu progreso de peso en los ejercicios. Muestra el volumen (repeticiones × peso) a lo largo del tiempo para los ejercicios donde has usado peso.',
    'progress.weight_progress.empty':
      'Aún no hay datos de peso. ¡Empieza a añadir peso a tus ejercicios para rastrear el progreso!',

    // Voice Cues
    'voice_cue.rest_complete': 'Descanso completo. ¿Listo para la siguiente serie?',
    'voice_cue.next_exercise': 'Siguiente ejercicio: {{name}}',
    'voice_cue.workout_start': 'Iniciando entrenamiento: {{name}}. ¡Buena suerte!',
    'voice_cue.rep': 'Rep {{count}}',
    'workout.hiit_mode': 'Modo HIIT/Tabata',
    'workout.work_time': 'Tiempo de Trabajo',
    'workout.start_interval': 'Iniciar Intervalo',
    'workout.running': 'En marcha...',
    'workout.phase_work': 'TRABAJO',
    'workout.phase_rest': 'DESCANSO',
    'workout.phase_complete': 'COMPLETO',
    'workout.phase_ready': 'LISTO',
    'workout.round': 'Ronda {{current}}/{{total}}',
    'voice_cue.workout_complete': 'Entrenamiento completado: {{name}}. ¡Excelente trabajo!',
    'voice_cue.set_reminder': 'Serie {{current}} de {{total}}',
    'voice_cue.hiit_work': 'Fase de trabajo: {{seconds}} segundos',
    'voice_cue.hiit_rest': 'Fase de descanso: {{seconds}} segundos',
    'voice_cue.rest_start': 'Temporizador de descanso iniciado: {{seconds}} segundos',
    'voice_cue.cooldown_start': 'Iniciando vuelta a la calma. ¡Sigue moviéndote!',
    'voice_cue.achievement_unlocked': 'Logro desbloqueado: {{name}}. {{description}}',

    // Achievements (M-03 FIX)
    'achievement.first_workout.name': 'Primera Sangre',
    'achievement.first_workout.description': 'Completa tu primer entrenamiento',
    'achievement.week_consistent.name': 'Semana Constante',
    'achievement.week_consistent.description': 'Entrena 3 veces en una semana',
    'achievement.five_workouts.name': 'Cinco Estrellas',
    'achievement.five_workouts.description': 'Completa 5 entrenamientos en total',
    'achievement.ten_workouts.name': 'Diez Fuertes',
    'achievement.ten_workouts.description': 'Completa 10 entrenamientos en total',
    'achievement.pushup_master.name': 'Maestro de Flexiones',
    'achievement.pushup_master.description': 'Completa 1000 flexiones en total',
    'achievement.easy_breezy.name': 'Fácil como el Agua',
    'achievement.easy_breezy.description': 'Califica un entrenamiento como "Muy Fácil"',
    'achievement.challenge_accepted.name': 'Desafío Aceptado',
    'achievement.challenge_accepted.description': 'Califica un entrenamiento como "Muy Difícil"',
    'achievement.twenty_workouts.name': 'Modo Bestia',
    'achievement.twenty_workouts.description': 'Completa 20 entrenamientos en total',
    'achievement.fifty_workouts.name': 'Leyenda',
    'achievement.fifty_workouts.description': 'Completa 50 entrenamientos en total',
    'achievement.unlocked': 'Logro Desbloqueado: {{name}}! {{description}}',

    // AI Workout
    ai_not_supported: 'El acceso a la cámara no es compatible con este navegador.',
    ai_config_unavailable:
      'El seguimiento de forma con IA aún no está disponible para este ejercicio. Elige otro ejercicio.',
    ai_config_load_error: 'No se pudieron cargar las configuraciones de ejercicios con IA.',
    ai_form_tracking: 'Seguimiento de Forma con IA',
    ai_stop: 'Detener',
    ai_select_exercise: 'Seleccionar Ejercicio',
    ai_select_exercise_prompt: 'Elige un ejercicio para rastrear...',
    ai_initializing: 'Inicializando cámara y detección de postura...',
    ai_reps: 'Repeticiones',
    ai_form_score: 'Puntuación de Forma',
    ai_target_reps: 'Repeticiones Objetivo',
    ai_waiting: 'Esperando cámara...',
    ai_auto_advance_enabled: 'Avanzar automáticamente al alcanzar las repeticiones objetivo',
    ai_info: 'Consejos para mejores resultados:',
    ai_info_lighting: 'Asegúrate de tener buena iluminación en tu cuerpo',
    ai_info_full_body: 'Mantén tu cuerpo completo visible en el encuadre de la cámara',
    ai_info_contrast: 'Usa ropa de alto contraste con tu fondo',
    ai_camera_error: 'Error al acceder a la cámara. Por favor permite los permisos de cámara.',
    ai_camera_not_allowed:
      'El permiso de cámara fue denegado. Por favor permite el acceso a la cámara en la configuración de tu navegador e intenta de nuevo.',
    ai_camera_not_found: 'No se encontró una cámara en este dispositivo.',
    ai_camera_in_use:
      'La cámara está en uso por otra app. Cierra otras aplicaciones de cámara e intenta de nuevo.',
    ai_model_load_error:
      'El modelo de IA no se pudo cargar. Verifica tu conexión e intenta de nuevo.',
    ai_offline_error:
      'El seguimiento de IA requiere conexión a internet para la primera carga. Por favor conéctate e intenta de nuevo.',
    ai_start_camera: 'Permitir Acceso a Cámara',
    ai_permission_explainer:
      'El seguimiento de forma con IA necesita acceso a la cámara para analizar tu forma en tiempo real.',
    ai_try_again: 'Intentar de Nuevo',
    ai_retry: 'Reintentar',
    ai_tracking_active: 'Seguimiento activo',
    ai_tracking_lost: 'Seguimiento perdido - reubícate',
    ai_confidence: 'Confianza',
    ai_mode: 'Modo IA',
    ai_start_tracking: 'Iniciar Seguimiento',
    ai_stop_tracking: 'Detener Seguimiento',
    ai_rep_count: 'Rep {{count}}',
    ai_target_reached: '¡Repeticiones objetivo alcanzadas: {{count}}!',
    ai_overlay_init_failed: 'Error al inicializar la superposición: {{error}}',
    'toast.ai_reps_completed': '¡Repeticiones objetivo alcanzadas: {{count}}!',

    // Vista Resumen
    'summary.complete_title': '¡Entrenamiento Completado!',
    'summary.completed_exercises': '¡Completaste {{count}} ejercicios hoy! ¡Gran trabajo!',
    'summary.total_volume': 'Volumen Total:',
    'summary.recent_achievements': '🎉 Logros Recientes',
    'summary.feedback_heading': '¿Cómo estuvo tu entrenamiento?',
    'summary.feedback_instruction':
      'Califica la dificultad para ayudarnos a mejorar tus futuros entrenamientos:',
    'summary.rating_easy': 'Muy Fácil',
    'summary.rating_right': 'Justo a mi Nivel',
    'summary.rating_hard': 'Muy Difícil',
    'summary.copy_clipboard': '📋 Copiar al Portapapeles',
    'summary.view_progress': '📈 Ver Progreso',
    'summary.view_profile': 'Ver Perfil',
    'summary.suggestion_easy_title': '💡 Sugerencia: ¡Intenta Aumentar la Intensidad!',
    'summary.suggestion_easy_intro': 'Si hoy se sintió muy fácil, considera:',
    'summary.suggestion_easy_1': 'Añadir más series o repeticiones a tus ejercicios',
    'summary.suggestion_easy_2': 'Reducir el descanso entre series (p. ej., de 60s a 45s)',
    'summary.suggestion_easy_3': 'Progresar a una variante más difícil de los ejercicios',
    'summary.suggestion_easy_4': 'Pasar a una rutina intermedia la próxima vez',
    'summary.suggestion_right_title': '👍 ¡Perfecto! ¡Sigue Así!',
    'summary.suggestion_right_desc':
      'Tu rutina actual parece adaptarse bien a tu nivel de condición física. Continúa con ella durante las próximas 2-3 semanas y luego considera progresar a una rutina un poco más difícil o añadir volumen.',
    'summary.suggestion_hard_title': '💪 ¡Buen Trabajo! Prueba Estos Ajustes:',
    'summary.suggestion_hard_intro': 'Si hoy se sintió muy difícil, considera:',
    'summary.suggestion_hard_1': 'Reducir el número de series (p. ej., de 3 a 2)',
    'summary.suggestion_hard_2': 'Usar variaciones de ejercicios más fáciles',
    'summary.suggestion_hard_3': 'Aumentar el tiempo de descanso entre series',
    'summary.suggestion_hard_4': 'Pasar a una rutina de principiante por ahora',

    // Finalización de Entrenamiento
    'completion.no_active': 'No hay un entrenamiento activo para completar.',
    'completion.achievement_unlocked': '🎉 ¡Logro Desbloqueado: {{name}}! {{description}}',
    'completion.stats_title': '📊 Estadísticas del Entrenamiento',
    'completion.total_duration': 'Duración Total:',
    'completion.total_sets': 'Series Completadas:',
    'completion.avg_rest': 'Descanso Promedio:',
    'completion.log_reps_prompt':
      '¡Gran trabajo! Ahora registremos las repeticiones que completaste en cada serie.',
    'completion.achievements_unlocked': '🎉 ¡Logros Desbloqueados!',
    'completion.target': 'Objetivo: {{sets}} series ✕ {{reps}} repeticiones',
    'completion.set_reps': 'Serie {{number}} - Repeticiones completadas:',
    'completion.weight_kg': 'Peso (kg):',
    'completion.weight_unit': 'Peso ({{unit}}):',
    'completion.save_log': 'Guardar Registro de Entrenamiento',

    // Detalle del Entrenamiento
    'workout_detail.stats_title': '📊 Estadísticas',
    'workout_detail.sets_completed': 'Series Completadas',
    'workout_detail.total_reps': 'Repeticiones Totales',
    'workout_detail.total_duration': 'Duración Total',
    'workout_detail.avg_rest': 'Descanso Promedio',
    'workout_detail.avg_set': 'Tiempo Promedio por Serie',
    'workout_detail.exercises_count': 'Ejercicios',
    'workout_detail.exercise_details': '💪 Detalle de Ejercicios',
    'workout_detail.table_set': 'Serie',
    'workout_detail.table_reps': 'Repeticiones',
    'workout_detail.table_weight': 'Peso (kg)',
    'workout_detail.table_set_time': 'Tiempo de Serie',
    'workout_detail.table_rest_time': 'Tiempo de Descanso',
    'workout_detail.copy_memory': '📋 Copiar al Portapapeles',
    'workout_detail.share': '📤 Compartir Entrenamiento',
    'workout_detail.back_profile': '← Volver al Perfil',
    'workout_detail.copy_title': '🏋 **Entrenamiento: {{name}}**',
    'workout_detail.copy_date': '📅 Fecha: {{date}}',
    'workout_detail.copy_stats': '📊 **Estadísticas**',
    'workout_detail.copy_sets': '- Series Completadas: {{count}}',
    'workout_detail.copy_reps': '- Repeticiones Totales: {{count}}',
    'workout_detail.copy_duration': '- Duración: {{duration}}',
    'workout_detail.copy_avg_rest': '- Descanso Promedio: {{duration}}',
    'workout_detail.copy_avg_set': '- Tiempo Promedio por Serie: {{duration}}',
    'workout_detail.copy_exercises': '💪 **Ejercicios**',
    'workout_detail.copy_target': 'Objetivo: {{sets}} series ✕ {{reps}} repeticiones',
    'workout_detail.copy_sets_label': 'Series:',
    'workout_detail.copy_set_line': '- Serie {{number}}: {{reps}} repeticiones',
    'workout_detail.copy_rest': ' | Descanso: {{duration}}',
    'workout_detail.copy_success':
      '¡Entrenamiento copiado al portapapeles! Puedes pegarlo donde quieras.',
    'workout_detail.copy_failed': 'No se pudo copiar el entrenamiento. Inténtalo de nuevo.',
    'workout_detail.share_copied': '¡Entrenamiento copiado! Compártelo con tu entrenador o amigos.',

    // Ajustes
    'settings.units_metric': 'Métrico (kg, cm)',
    'settings.units_imperial': 'Imperial (lb, pulgadas)',
    'settings.theme_light': 'Claro',
    'settings.theme_dark': 'Oscuro',
    'settings.theme_system': 'Predeterminado del Sistema',
    'settings.font_small': 'Pequeña',
    'settings.font_medium': 'Mediana',
    'settings.font_large': 'Grande',
    'settings.toggle_on': 'Activado',
    'settings.toggle_off': 'Desactivado',

    // Perfil
    'profile.exercises_count': '{{count}} ejercicios',
    'profile.backup_restore_desc':
      'Copia de Seguridad y Restauración: Exporta tu historial de entrenamientos y rutinas, o restaura desde un archivo de respaldo.',
    'profile.storage_loading': 'Cargando estadísticas de almacenamiento...',
    'profile.clear_confirm':
      'Esto eliminará TODOS tus datos, incluidos entrenamientos, rutinas y ejercicios personalizados. ¡No se puede deshacer!',
    'profile.clear_success': 'Todos los datos eliminados ({{count}} elementos). Recarga la página.',
    'profile.clear_failed': 'No se pudieron eliminar los datos. Inténtalo de nuevo.',
    'profile.storage_used': 'Almacenamiento Usado:',
    'profile.data_items': 'Elementos de Datos: {{count}} elementos en {{stores}} almacenes',
    'profile.storage_nearly_full':
      '⚠️ ¡Almacenamiento casi lleno! Considera eliminar datos antiguos o exportar una copia de seguridad.',
    'profile.storage_getting_full':
      '⚠️ El almacenamiento se está llenando. Considera una limpieza periódica.',
    'profile.storage_load_error': 'No se pudieron cargar las estadísticas de almacenamiento.',
    'profile.chart_weight': 'Peso (kg/lb)',
    'profile.chart_reps': 'Repeticiones por entrenamiento',

    // Detalle de Rutina
    'routine_details.weight': 'Peso',
    'routine_details.duration_min': '{{minutes}} min',
    'routine_details.muscle_alt': 'Músculo {{id}}',
    'routine_details.muscle_front': 'Sistema Muscular Frontal',
    'routine_details.muscle_back': 'Sistema Muscular Posterior',
    'routine_details.copy_exercise_line':
      '- {{name}}: {{sets}} series ✕ {{reps}} repeticiones (Descanso: {{rest}}s)',
    'routine_details.copy_weight_append': ', Peso: {{weight}}kg',
    'routine_details.warmup_failed':
      'No se pudo generar un calentamiento. Intenta añadir ejercicios que trabajen grupos musculares específicos.',
    'routine_details.warmup_confirm':
      '¿Generar un calentamiento personalizado dirigido a los músculos de esta rutina? Esto reemplazará el calentamiento actual.',
    'routine_details.warmup_confirm_duration': 'Duración estimada: {{duration}} minutos',
    'routine_details.warmup_confirm_exercises': 'Lista de ejercicios: {{names}}',
    'routine_details.warmup_success': '¡Calentamiento generado con éxito! {{duration}} minutos.',
    'routine_details.warmup_error': 'No se pudo generar el calentamiento. Inténtalo de nuevo.',

    // Detalle del Módulo de Habilidades
    'skill_module_detail.title': 'Módulo de Habilidades',
    'skill_module_detail.load_error':
      'No se pudo cargar el módulo de habilidades. Inténtalo de nuevo más tarde.',
    'skill_module_detail.back_modules': '← Volver a Módulos',
    'skill_module_detail.total_exercises': 'Ejercicios Totales:',
    'skill_module_detail.progression': 'Ruta de Progresión',
    'skill_module_detail.progression_desc':
      'Completa estos ejercicios en orden para dominar {{name}}',
    'skill_module_detail.exercise_fallback': 'Ejercicio {{id}}',
    'skill_module_detail.completed': '✅ Completado',
    'skill_module_detail.equipment_fallback': 'Equipo {{id}}',
    'skill_module_detail.difficulty_fallback': 'Dificultad {{id}}',
    'skill_module_detail.view_details': 'Ver Detalles →',
    'skill_module_detail.congrats': '🎉 ¡Felicidades!',
    'skill_module_detail.congrats_desc':
      'Has completado todos los ejercicios de la progresión {{name}}. ¡Gran trabajo por tu dedicación y progreso!',

    // Árbol de Habilidades
    'skills_tree.basic_skills': 'Habilidades Básicas',
    'skills_tree.progress_label': '{{percent}}% Completado ({{completed}}/{{total}} ejercicios)',
    'skills_tree.desc_1':
      'Ruta de progresión visual organizada por cadenas de requisitos previos (de izquierda a derecha).',
    'skills_tree.desc_2':
      'Verde = Completado, Naranja = Listo para desbloquear (→ = siguiente ejercicio), Gris = Requiere requisitos previos, Azul = Disponible.',
    'skills_tree.desc_3':
      'Líneas discontinuas moradas = Dependencias de módulos (intensidad del color = finalización del módulo de requisitos).',
    'skills_tree.legend': 'Leyenda',
    'skills_tree.legend_completed': 'Completado',
    'skills_tree.legend_unlockable': 'Listo para Desbloquear',
    'skills_tree.legend_prereq': 'Requiere Requisitos Previos',
    'skills_tree.legend_available': 'Disponible',
    'skills_tree.legend_next': 'Siguiente Ejercicio',
    'skills_tree.tooltip_completed': ' - Completado',
    'skills_tree.tooltip_next': ' - Siguiente Ejercicio',
    'skills_tree.view_exercise': 'Ver Ejercicio →',

    // Formulario de Ejercicio
    'exercise_form.name_placeholder': 'p. ej., Lagartijas',
    'exercise_form.description_placeholder': 'Describe el ejercicio...',
    'exercise_form.skill_placeholder': 'p. ej., Variaciones de Lagartijas',
    'exercise_form.select_difficulty': 'Seleccionar Dificultad...',
    'exercise_form.image_url': 'URL de la Imagen (opcional)',
    'exercise_form.image_url_title': 'Ingresa la ruta o URL de la imagen',
    'exercise_form.video_url': 'URL del Video (opcional)',
    'exercise_form.video_url_title': 'Ingresa la ruta o URL del video',
    'exercise_form.select_prereq': '-- Seleccionar Requisitos Previos --',
    'exercise_form.prereq_hint':
      'Mantén presionada Ctrl/Cmd para seleccionar varios ejercicios que sean requisitos previos para este ejercicio.',
    'exercise_form.select_progressions': '-- Seleccionar Progresiones --',
    'exercise_form.progression_hint':
      'Mantén presionada Ctrl/Cmd para seleccionar varios ejercicios que sean progresiones de este.',
    'exercise_form.form_cue_placeholder': 'p. ej., Mantén tu core firme',
    'exercise_form.mistake_placeholder': 'p. ej., No dejes caer las caderas',
    'exercise_form.remove': 'Eliminar',

    // Exercise Form - Toast messages (M-09 FIX)
    'exercise_form.error_loading_reference_data': 'Error al cargar los datos de referencia',
    'exercise_form.error_loading_exercise': 'Error al cargar el ejercicio',
    'exercise_form.validation_unavailable':
      'Servicio de validación no disponible. Actualiza e inténtalo de nuevo.',
    'exercise_form.exercise_updated': '¡Ejercicio actualizado correctamente!',
    'exercise_form.error_updating': 'Error al actualizar el ejercicio',
    'exercise_form.exercise_added': '¡Ejercicio añadido correctamente! (ID: {{id}})',
    'exercise_form.error_adding': 'Error al añadir el ejercicio',
    'exercise_form.no_exercise_selected': 'No hay ejercicio seleccionado para eliminar',
    'exercise_form.exercise_deleted': '¡Ejercicio eliminado correctamente!',
    'exercise_form.error_deleting': 'Error al eliminar el ejercicio',
    'exercise_form.exercise_not_found': 'Ejercicio no encontrado',
    'exercise_form.exercise_not_found_id': 'Ejercicio no encontrado con ID: {{id}}',
    'exercise_form.delete_confirm': '¿Eliminar "{{name}}"? Esta acción no se puede deshacer.',
    'exercise_form.with_details': '{{message}}: {{details}}',
    'exercise_form.item_placeholder': 'Ingresa un elemento...',

    // Caché de Datos
    'data_cache.init_failed':
      'Error al inicializar la caché de datos. Algunas funciones pueden no funcionar correctamente.',
    'data_cache.sync_failed': 'Error al sincronizar la caché de datos. Inténtalo de nuevo.',
    'data_cache.clear_failed': 'Error al limpiar la caché de datos.',
    'data_cache.reload_failed':
      'Error al recargar la caché de datos para el idioma. Inténtalo de nuevo.',
    'toast.dismiss': 'Descartar',

    // Image Service (M-10 FIX)
    'image_service.image_not_available': 'Imagen no disponible',
    'image_service.muscle_diagrams_not_available': 'Diagramas musculares no disponibles',
    'image_service.diagram_not_available': 'Diagrama no disponible',
    'image_service.video_not_supported': 'Tu navegador no soporta la etiqueta de video.',
    'image_service.no_image': 'Sin Imagen',
    'image_service.muscle_alt': 'Músculo {{id}}',

    // Constructor
    'builder.unknown_exercise': 'Ejercicio Desconocido',
    'builder.weight_label': 'Peso:',
    'builder.exercises_count': '{{count}} ejercicios',
    'builder.exercise_fallback': 'Ejercicio {{number}}',
    'builder.remove_exercise_title': 'Eliminar Ejercicio',
    'builder.remove_confirm_text':
      '¿Estás seguro de que quieres eliminar "{{name}}" de esta rutina? Esto no eliminará el ejercicio en sí.',
    'builder.already_in_section': '"{{name}}" ya está en esta sección.',
    'builder.tip_more_exercises':
      'Consejo: las rutinas con al menos 3 ejercicios son más efectivas.',

    // Administración de Módulos
    'module_admin.exercise_fallback': 'Ejercicio {{id}}',
    'module_admin.selected_count': '({{count}} seleccionados)',
    'module_admin.delete_module': 'Eliminar Módulo',
    'module_admin.unknown_level': 'Desconocido',
    'module_admin.level_format': 'Nivel {{id}}',

    // Vista de Error
    'error.default_message': 'Ocurrió un error inesperado. Inténtalo de nuevo.',

    // Incorporación
    'onboarding.name_title': 'Usa solo letras, números, espacios, guiones, apóstrofes y comas',

    // Inicio
    'home.default_name': 'Atleta',
    'home.featured.routine_default_desc': 'Una rutina de entrenamiento completa',
    'home.featured.exercises_count': '{{count}} ejercicios',
    'home.recent.total_reps': '{{count}} repeticiones totales',

    // Vista de Ejercicios
    'exercises.difficulty_fallback': 'Dificultad {{id}}',
    'exercises.previous_page': 'Página anterior',
    'exercises.next_page': 'Página siguiente',
    'exercises.showing_favorites': '★ Mostrando Favoritos',
    'exercises.favorites_only': '★ Solo Favoritos',
    'exercises.aria_add': 'Añadir nuevo ejercicio',
    'exercises.aria_filter': 'Filtrar ejercicios por nombre',
    'exercises.aria_favorites_toggle': 'Alternar vista de solo favoritos',
    'exercises.aria_open_filters': 'Abrir menú de filtros',
    'exercises.aria_pagination': 'Paginación de ejercicios',
    'exercises.aria_page_numbers': 'Números de página',
    'exercises.aria_close_filters': 'Cerrar filtros',
    'exercise_details.remove_favorite': 'Quitar de favoritos',
    'exercise_details.add_favorite': 'Agregar a favoritos',
    'exercise_form.edit_title': 'Editar Ejercicio',

    // Exportar/Importar
    'export_import.download_btn': '⬇ Descargar Copia de Seguridad',
    'export_import.no_data':
      '¡Aún no hay datos para exportar. Completa algunos entrenamientos primero!',
    'export_import.backup_created': 'Copia de seguridad creada:',
    'export_import.includes': 'Incluye:',
    'export_import.backup_hint':
      'Este archivo puede usarse para restaurar tus datos en otro dispositivo.',
    'export_import.import_title': 'Importar Datos',
    'export_import.clear_user_data': 'Borrar Datos del Usuario',
    'export_import.select_file': '📁 Seleccionar Archivo de Respaldo',
    'export_import.note': 'Nota:',
    'export_import.merge_desc':
      'Los datos importados se fusionarán con los datos existentes. Los entrenamientos duplicados (mismo ID) se omitirán.',
    'export_import.clear_my_data_btn': '🗑 Borrar Todos Mis Datos',
    'export_import.generating': 'Generando...',
    'export_import.export_counts':
      '{{workouts}} entrenamientos, {{routines}} rutinas, {{modules}} módulos',
    'export_import.backup_downloaded': '✅ Copia de Seguridad Descargada',
    'export_import.download_another': '⬇ Descargar Otra Copia de Seguridad',
    'export_import.error_label': 'Error: ',
    'export_import.importing': 'Importando...',
    'export_import.import_complete': '✅ ¡Importación Completada!',
    'export_import.stats_workouts': 'Entrenamientos: {{imported}} importados, {{skipped}} omitidos',
    'export_import.stats_routines': 'Rutinas: {{imported}} importadas, {{skipped}} omitidas',
    'export_import.stats_modules':
      'Módulos de Habilidades: {{imported}} importados, {{skipped}} omitidos',
    'export_import.errors': 'Errores:',
    'export_import.import_failed': '❌ Importación Fallida:',
    'export_import.validation_errors': 'Errores de Validación:',
    'export_import.clear_confirm_long':
      '¿Estás seguro de que quieres eliminar TODO tu historial de entrenamientos, rutinas personalizadas y módulos de habilidades? Esto no se puede deshacer.',
    'export_import.clearing': 'Borrando...',
    'export_import.data_cleared': '✅ ¡Datos Borrados!',
    'export_import.deleted_workouts': '{{count}} entrenamientos eliminados',
    'export_import.deleted_routines': '{{count}} rutinas eliminadas',
    'export_import.deleted_modules': '{{count}} módulos de habilidades eliminados',

    // Notificaciones
    'notification.rest_complete': '¡Descanso Completado!',
    'notification.time_to_start': '¡Hora de empezar: {{name}}!',
    'notification.workout_time': '¡Hora del Entrenamiento Programado!',
    'notification.time_for': 'Hora de: {{name}}',
    'notification.next_exercise': 'Siguiente ejercicio',
    'notification.scheduled_workout': 'Tu entrenamiento programado',

    // Resumen de entrenamiento - Compartir
    'summary.sharing.workout_complete': '¡Entrenamiento Completado!',
    'summary.sharing.routine': 'Rutina: {{name}}',
    'summary.sharing.date': 'Fecha: {{date}}',
    'summary.sharing.stats': 'Estadísticas',
    'summary.sharing.duration': 'Duración: {{duration}}',
    'summary.sharing.total_sets': 'Series Totales: {{count}}',
    'summary.sharing.total_reps': 'Repeticiones Totales: {{count}}',
    'summary.sharing.avg_rest': 'Descanso Promedio: {{duration}}',
    'summary.sharing.avg_set': 'Tiempo Promedio por Serie: {{duration}}',
    'summary.sharing.exercises': 'Ejercicios',
    'summary.sharing.exercise_name': 'Ejercicio: {{name}}',
    'summary.sharing.target': 'Objetivo: {{sets}} series ✕ {{reps}} repeticiones',
    'summary.sharing.set_line': 'Serie {{number}}: {{reps}} repeticiones',
    'summary.sharing.rest_line': 'Descanso: {{duration}}',
    'summary.sharing.weight_line': 'Peso: {{weight}}',
    'summary.sharing.reps': 'repeticiones',
    'summary.sharing.encouragement': '¡Gran trabajo! ¡Sigue superando tus límites! 💯',
    'summary.sharing.set': 'Serie',

    // Workout Timer
    'workout.rest_time': 'Tiempo de Descanso',
    'workout.seconds': 's',
    'workout.interval_summary': '{{work}} trabajo / {{rest}} descanso',

    // Volume formatting
    'volume.reps': 'repeticiones',

    // Routines - Toast messages
    'routines.not_found': 'Rutina no encontrada.',
    'routines.copy_success': '¡Rutina copiada al portapapeles!',
    'routines.copy_failed': 'Error al copiar la rutina al portapapeles.',
    'routines.delete_confirm':
      '¿Estás seguro de que quieres eliminar "{{name}}"? Esta acción no se puede deshacer.',
    'routines.delete_error': 'Error al eliminar la rutina. Por favor, intenta de nuevo.',
    'routines.delete_success': '¡Rutina eliminada exitosamente!',
    'routines.delete_failed': 'Error al eliminar la rutina. Por favor, intenta de nuevo.',
    'routines.delete_confirm_recovery':
      '¿Estás seguro de que quieres eliminar "{{name}}"? Puedes recuperarlo durante 30 días desde la sección "Eliminados recientemente" de abajo.',

    // Profile - Delete confirmations
    'profile.delete_metric_confirm': '¿Eliminar esta métrica?',
    'profile.delete_workout_confirm': '¿Eliminar este entrenamiento del historial?',
    'profile.delete_workout_failed': 'Error al eliminar el entrenamiento',

    // Module Admin - Delete confirmations
    'module_admin.delete_confirm': '¿Estás seguro de que quieres eliminar este módulo?',
    'module_admin.delete_success': '¡Módulo eliminado exitosamente!',
    'module_admin.delete_failed': 'Error al eliminar módulo: ',

    // Summary - Share messages
    'summary.no_workout_to_share': 'No hay entrenamiento para compartir.',
    'summary.copy_success': '¡Resumen del entrenamiento copiado al portapapeles!',
    'summary.copy_fallback': 'Copia el resumen del entrenamiento a continuación:',
    'summary.share_success': 'Entrenamiento compartido exitosamente',

    // Skill Modules - Load error
    'skill_modules.load_failed':
      'Error al cargar los módulos de habilidades. Usando módulos predeterminados.',

    // Error Boundary
    'error_boundary.workout_error': 'Error de Entrenamiento',
    'error_boundary.exercise_error': 'Error de Ejercicio',
    'error_boundary.program_error': 'Error de Programa',
    'error_boundary.application_error': 'Error de Aplicación',
    'error_boundary.try_again': 'Intentar de Nuevo',
    'error_boundary.refresh_message': 'Por favor actualiza la página para recuperarte.',
    'error_boundary.context': 'Contexto',
    'error_boundary.technical_details': 'Mostrar detalles técnicos',
    'error_boundary.go_home': 'Ir al Inicio',
    'error_boundary.refresh_page': 'Actualizar Página',
    'error_boundary.no_stack_trace': 'Sin traza de pila',
    'error_boundary.unknown_error': 'Error desconocido',
    'error_boundary.indexeddb_failed': 'Error en la operación de IndexedDB',

    // Data Sync - Update messages
    'data_sync.updating': 'Updating exercise data...',
    'data_sync.success': '¡Datos actualizados exitosamente!',

    // Edit Session
    'edit_session.unsaved_changes_warning':
      'Tienes cambios sin guardar. ¿Estás seguro de que quieres salir?',
    'edit_session.discard_changes_warning':
      'Tienes cambios sin guardar. ¿Estás seguro de que quieres descartarlos?',

    // Install Prompt
    'install_prompt.message': '¡Instala Dominio de Calistenia para acceso sin conexión!',
    'routines.restored': '¡Rutina restaurada exitosamente!',
    'profile.metrics_saved': 'Métrica guardada',
    'progress.every': 'Cada',
    'shared_workout.anonymous': 'Anónimo',
    'shared_workout.load_error': 'Error al cargar el entrenamiento compartido.',
    'shared_workout.malformed_data': 'Los datos del entrenamiento compartido no son válidos.',
    'shared_workout.unknown_exercise': 'Ejercicio Desconocido',
  },
};

/**
 * Get the current locale from localStorage, default to 'en'
 * The value is cached after the first read to avoid a localStorage lookup
 * on every t() call (getLocale runs inside the 60fps AI overlay draw loop).
 */
let cachedLocale = null;

export function getLocale() {
  if (cachedLocale === null) {
    try {
      cachedLocale = localStorage.getItem('locale') || 'en';
    } catch {
      cachedLocale = 'en';
    }
  }
  return cachedLocale;
}

/**
 * Set the locale and persist to localStorage
 * Also clears and reinitializes the data cache to load locale-specific data
 */
export function setLocale(locale) {
  if (!translations[locale]) {
    logger.warn(`i18n: locale "${locale}" not supported, falling back to 'en'`);
    locale = 'en';
  }
  try {
    localStorage.setItem('locale', locale);
  } catch {
    // ignore storage restrictions
  }
  cachedLocale = locale;
  // Update html lang attribute for accessibility
  document.documentElement.lang = locale;
  // Dispatch event so other components can react
  document.dispatchEvent(new CustomEvent('localeChange', { detail: { locale } }));

  // The actual data reload is handled by the localeChange event listener in main.js
  // This just removes the old dynamic import that caused 404s
}

/**
 * Get all available locales
 */
export function getAvailableLocales() {
  // LOW-008 FIX: Use locale metadata map for scalability
  const localeMetadata = {
    en: { name: 'English', nativeName: 'English' },
    es: { name: 'Spanish', nativeName: 'Español' },
  };

  return Object.keys(translations).map((code) => ({
    code,
    name: localeMetadata[code]?.name || code,
    nativeName: localeMetadata[code]?.nativeName || code,
  }));
}

/**
 * Translate a key with optional parameter interpolation.
 * Accepts either an object of interpolation params ({ name: 'John' }) or a
 * string fallback shown when the key is missing (e.g. t('nav.progress', 'Progress')).
 *
 * NOTE: Param values are inserted into the translated string raw (no escaping).
 * If a param value may contain user input that ends up rendered via innerHTML,
 * escape it before passing it in (e.g. with escapeHtml from './utils/html-helpers.js').
 * @param {string} key - The translation key (e.g., 'home.welcome')
 * @param {object|string} params - Optional parameters for interpolation (e.g., { name: 'John' }) or a fallback string
 * @returns {string} The translated string
 */
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function t(key, params = {}) {
  let fallback = null;
  if (typeof params === 'string') {
    fallback = params;
    params = {};
  }

  const locale = getLocale();
  let text = translations[locale]?.[key];

  // Fallback to English if translation missing
  if (!text) {
    text = translations.en?.[key];
    if (!text) {
      logger.warn(`i18n: missing translation for "${key}" in "${locale}"`);
      return fallback !== null ? fallback : key; // Return the fallback, or the key itself
    }
  }

  // M-26 FIX: Handle array values gracefully (e.g., progress.day_of_week)
  // Arrays are returned as-is for callers that need indexed access
  if (Array.isArray(text)) {
    return text;
  }

  // Interpolate parameters: {{paramName}}
  Object.keys(params).forEach((param) => {
    text = text.replace(new RegExp(`\\{\\{${escapeRegExp(param)}\\}\\}`, 'g'), params[param]);
  });

  // M-23: warn when a placeholder was left unsubstituted.
  if (/\{\{[^{}]+\}\}/.test(text)) {
    logger.warn(`i18n: unsubstituted placeholder in "${key}" (${locale})`);
  }

  return text;
}

// Auto-detect locale from browser language on first load.
// Accepts full language tags (e.g. 'es-MX') and falls back to the base
// language before defaulting to 'en'.
(function autoDetectLocale() {
  if (!localStorage.getItem('locale')) {
    const browserLang = navigator.language || navigator.userLanguage || '';
    const lang = browserLang.toLowerCase();
    let detected = translations[lang] ? lang : null;
    if (!detected && lang.includes('-')) {
      const base = lang.split('-')[0];
      detected = translations[base] ? base : null;
    }
    localStorage.setItem('locale', detected || 'en');
  }

  // M-22 FIX: Set document.documentElement.lang on module init
  // This ensures screen readers and SEO see the correct language from the start
  const locale = localStorage.getItem('locale') || 'en';
  document.documentElement.lang = locale;
})();
