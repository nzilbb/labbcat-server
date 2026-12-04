import { Component, OnInit, Inject, Input } from '@angular/core';
import { MessageService } from '../message.service';
import { LabbcatService } from '../labbcat.service';
import { User } from '../user';
// TODO use routerLink instead of href
@Component({
    selector: 'lib-main-menu',
    templateUrl: './main-menu.component.html',
    styleUrl: './main-menu.component.css'
})
export class MainMenuComponent {
    @Input() app: string;
    imagesLocation : string;
    baseUrl : string;
    user : User;
    docExists = true; // TODO
    helpLink : string;
    constructor(
        private labbcatService : LabbcatService,
        private messageService : MessageService,
        @Inject('environment') private environment
    ) {
        this.imagesLocation = this.environment.imagesLocation;
        this.baseUrl = this.environment.baseUrl;
    }
    ngOnInit() : void {        
        this.readUserInfo();
        this.subscribeToHelpLinks();
    }
    readUserInfo() : Promise<void> {
        return new Promise((resolve, reject) => {
            this.labbcatService.labbcat.getUserInfo((user, errors, messages) => {
                this.user = user as User;
                resolve();
            });
        });
    }
    openHelp(event: Event): void {
        window.open(
            this.helpLink,
            'help',
            'height=600,width=800,toolbar=yes,menubar=no,scrollbars=yes,resizable=yes,location=no,directories=no,status=no')
            .focus();
        event.preventDefault();
    }
    subscribeToHelpLinks() : void {
        // TODO doc help for admins
        window.addEventListener("message", (message) => {
            if (message.data.app) {
                if (message.data.help) {
                    this.helpLink = message.data.help;
                } else if (message.data.url) {
                    const url = message.data.url
                        .replace(/#.*/,"") // strip off any hashes
                        .replace(/\?.*/,"") // strip off any parameters
                        .replace(/^\//,""); // strip off leading slash
                    if (url && url != "/") {
                        this.helpLink = `${this.baseUrl}${url}.help`;
                    } else {
                        this.helpLink = "";
                    }
                }
            }
        });
    }
}
