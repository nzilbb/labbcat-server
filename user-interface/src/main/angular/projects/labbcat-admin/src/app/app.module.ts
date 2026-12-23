import { BrowserModule } from '@angular/platform-browser';
import { NgModule } from '@angular/core';
import { RouterModule } from '@angular/router';
import { HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { CKEditorModule } from '@ckeditor/ckeditor5-angular';

import { environment } from '../environments/environment';

import { AppComponent } from './app.component';
import { LabbcatCommonModule, TaskComponent, PendingChangesGuard, AboutComponent, LoginComponent } from 'labbcat-common';
import { AdminCorporaComponent } from './admin-corpora/admin-corpora.component';
import { AdminEpisodeOrganiserComponent } from './admin-episode-organiser/admin-episode-organiser.component';
import { AdminMenuComponent } from './admin-menu/admin-menu.component';
import { AdminMenuUtilitiesComponent } from './admin-menu-utilities/admin-menu-utilities.component';
import { AdminProjectsComponent } from './admin-projects/admin-projects.component';
import { AdminTracksComponent } from './admin-tracks/admin-tracks.component';
import { AdminRolesComponent } from './admin-roles/admin-roles.component';
import { AdminRolePermissionsComponent } from './admin-role-permissions/admin-role-permissions.component';
import { AdminRoleUsersComponent } from './admin-role-users/admin-role-users.component';
import { AdminSystemAttributesComponent } from './admin-system-attributes/admin-system-attributes.component';
import { AdminTranscriptTypesComponent } from './admin-transcript-types/admin-transcript-types.component';
import { AdminAnnotatorComponent } from './admin-annotator/admin-annotator.component';
import { AdminAnnotatorsComponent } from './admin-annotators/admin-annotators.component';
import { AdminAnnotatorTasksComponent } from './admin-annotator-tasks/admin-annotator-tasks.component';
import { AdminAnnotatorTaskParametersComponent } from './admin-annotator-task-parameters/admin-annotator-task-parameters.component';
import { AdminAnnotatorExtComponent } from './admin-annotator-ext/admin-annotator-ext.component';
import { AdminUsersComponent } from './admin-users/admin-users.component';
import { AdminChangePasswordComponent } from './admin-change-password/admin-change-password.component';
import { AdminLayersComponent } from './admin-layers/admin-layers.component';
import { AdminDashboardComponent } from './admin-dashboard/admin-dashboard.component';
import { AdminLayerLabelsComponent } from './admin-layer-labels/admin-layer-labels.component';
import { AdminAnnotationsComponent } from './admin-annotations/admin-annotations.component';
import { AdminAttributesComponent } from './admin-attributes/admin-attributes.component';
import { AdminCategoriesComponent } from './admin-categories/admin-categories.component';
import { AdminAgreementComponent } from './admin-agreement/admin-agreement.component';
import { AdminFormattersComponent } from './admin-formatters/admin-formatters.component';
import { AdminFormatterComponent } from './admin-formatter/admin-formatter.component';
import { AdminUpgradeComponent } from './admin-upgrade/admin-upgrade.component';
import { AdminExportComponent } from './admin-export/admin-export.component';
import { AdminTasksComponent } from './admin-tasks/admin-tasks.component';
import { AdminTaskResourcesComponent } from './admin-task-resources/admin-task-resources.component';
import { AdminTaskStepsComponent } from './admin-task-steps/admin-task-steps.component';
import { AdminTaskStepComponent } from './admin-task-step/admin-task-step.component';
import { AdminTaskAttributesComponent } from './admin-task-attributes/admin-task-attributes.component';
import { AdminTaskAttributeOptionsComponent } from './admin-task-attribute-options/admin-task-attribute-options.component';
import { AdminTaskAttributeValidationComponent } from './admin-task-attribute-validation/admin-task-attribute-validation.component';
import { AdminTaskRemindersComponent } from './admin-task-reminders/admin-task-reminders.component';
import { ActivityComponent } from './activity/activity.component';

@NgModule({
    declarations: [
        AppComponent,
        AdminCorporaComponent,
        AdminEpisodeOrganiserComponent,
        AdminMenuComponent,
        AdminMenuUtilitiesComponent,
        AdminProjectsComponent,
        AdminTracksComponent,
        AdminRolesComponent,
        AdminRolePermissionsComponent,
        AdminSystemAttributesComponent,
        AdminTranscriptTypesComponent,
        AdminAnnotatorComponent,
        AdminAnnotatorsComponent,
        AdminAnnotatorTasksComponent,
        AdminAnnotatorTaskParametersComponent,
        AdminAnnotatorExtComponent,
        AdminRoleUsersComponent,
        AdminUsersComponent,
        AdminChangePasswordComponent,
        AdminLayersComponent,
        AdminLayerLabelsComponent,
        AdminAnnotationsComponent,
        AdminAttributesComponent,
        AdminCategoriesComponent,
        AdminDashboardComponent,
        AdminAgreementComponent,
        AdminFormattersComponent,
        AdminFormatterComponent,
        AdminUpgradeComponent,
        AdminExportComponent,
        AdminTasksComponent,
        AdminTaskStepComponent,
        AdminTaskStepsComponent,
        AdminTaskResourcesComponent,
        AdminTaskAttributesComponent,
        AdminTaskAttributeOptionsComponent,
        AdminTaskAttributeValidationComponent,
        AdminTaskRemindersComponent,
        ActivityComponent
    ],
    imports: [
        BrowserModule,
        HttpClientModule,
        CKEditorModule,
        RouterModule.forRoot([
            { path: 'login', component: LoginComponent },
            { path: 'task', component: TaskComponent },
            
            { path: 'utilities', component: AdminMenuUtilitiesComponent },
            { path: 'transcriptTypes', component: AdminTranscriptTypesComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'corpora', component: AdminCorporaComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'episodes', component: AdminEpisodeOrganiserComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'projects', component: AdminProjectsComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'tracks', component: AdminTracksComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'users', component: AdminUsersComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'users/:user', component: AdminChangePasswordComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'roles', component: AdminRolesComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'roles/:role_id/permissions', component: AdminRolePermissionsComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'roles/:role_id/users', component: AdminRoleUsersComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'attributes', component: AdminSystemAttributesComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'annotator', component: AdminAnnotatorComponent },
            { path: 'annotator/:annotatorId/tasks', component: AdminAnnotatorTasksComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'annotator/:annotatorId/tasks/:taskId', component: AdminAnnotatorTaskParametersComponent },
            { path: 'annotator/:annotatorId/ext', component: AdminAnnotatorExtComponent },
            { path: 'annotators', component: AdminAnnotatorsComponent },
            { path: 'layers/validLabels/:layerId', component: AdminLayerLabelsComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'layers/validLabels', component: AdminLayerLabelsComponent,
              canDeactivate: [PendingChangesGuard] },
            { path: 'layers/annotations/:layerId', component: AdminAnnotationsComponent },
            { path: 'layers/annotations', component: AdminAnnotationsComponent },
            { path: 'layers/:scope', component: AdminLayersComponent},
            { path: 'attributes/:scope', component: AdminAttributesComponent},
            { path: 'categories/:scope', component: AdminCategoriesComponent},
            { path: 'dashboard/:scope', component: AdminDashboardComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'agreement', component: AdminAgreementComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'formatters', component: AdminFormattersComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'formatter/:mimeType', component: AdminFormatterComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'upgrade', component: AdminUpgradeComponent},
            { path: 'export', component: AdminExportComponent},
            { path: 'tasks', component: AdminTasksComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'task/resources/:task_id', component: AdminTaskResourcesComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'task/attributes/:task_id/:scope', component: AdminTaskAttributesComponent},
            { path: 'task/steps/:task_id', component: AdminTaskStepsComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'task/options/:task_id/:scope/:attribute', component: AdminTaskAttributeOptionsComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'task/validation/:task_id/:scope/:attribute', component: AdminTaskAttributeValidationComponent,
              canDeactivate: [PendingChangesGuard]},
            { path: 'task/reminders/:task_id', component: AdminTaskRemindersComponent,
              canDeactivate: [PendingChangesGuard]},
        ]), // TODO add { path: '**', component: PageNotFoundComponent }
        FormsModule,
        LabbcatCommonModule.forRoot(environment)
    ],
    providers: [],
    bootstrap: [AppComponent]
})
export class AppModule { }
