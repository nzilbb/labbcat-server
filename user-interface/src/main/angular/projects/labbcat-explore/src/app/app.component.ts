import { Component, OnInit } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { catchError, map, tap } from 'rxjs/operators';
import { environment } from '../environments/environment';
import { Router, NavigationEnd } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { LabbcatService, User } from 'labbcat-common';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.css']
})
export class AppComponent implements OnInit {
    user : User;
    production = environment.production;
    baseUrl = environment.baseUrl;
    imagesLocation = environment.imagesLocation;
    title = "";
    header = "";
    footer = "";
    constructor(
        private router: Router,
        private titleService: Title,
        private labbcatService: LabbcatService,
        private http: HttpClient
    ) {
        router.events.subscribe((event) => {
            if (event instanceof NavigationEnd) {
                // get header and footer
                // this.http.get(`${environment.baseUrl}/header`, {responseType: "text"})
                //     .subscribe((html) => this.header = html);
                this.http.get(`${environment.baseUrl}/footer`, {responseType: "text"})
                     .subscribe((html) => this.footer = html);
                // publish page changes, so the page header can update help links 
                window.postMessage({
                    app: "labbcat-explore",
                    url: event.url
                });
                let h1 = document.getElementById("title");
                if (h1 && h1.textContent) {
                    this.setPageTitle(h1.textContent);
                } else { // no title element, so use URL
                    this.setPageTitle(event.url
                        .replace(/^\//,"") // strip initial slash
                        .replace(/\//g," » ") // transform remaining slashes
                        .replace(/[\?#].*/,"")); // strip off request parameters
                    // wait half a sec and try again
                    setTimeout(()=>{
                        h1 = document.getElementById("title");
                        if (h1 && h1.textContent) {
                            this.setPageTitle(h1.textContent);
                        } else { // try one more time
                            setTimeout(()=>{
                                h1 = document.getElementById("title");
                                if (h1 && h1.textContent) {
                                    this.setPageTitle(h1.textContent);
                                }
                            }, 2000);
                        }
                    }, 500);
                }
            }
        });
    }

    ngOnInit(): void {
        this.readUserInfo();
    }
    
    readUserInfo() : Promise<void> {
        return new Promise((resolve, reject) => {
            this.labbcatService.labbcat.getUserInfo((user, errors, messages) => {
                this.user = user as User;
                resolve();
            });
        });
    }
    
    setPageTitle(pageTitle: string) {
        if (!this.title) {
            setTimeout(()=>{ // wait for the corpus title to come in
                if (!this.title) this.title = this.labbcatService.title;
                // then try again
                this.setPageTitle(pageTitle);
            }, 100);
        } else {
            if (pageTitle != this.title) {
                this.titleService.setTitle(`${pageTitle} - ${this.title}`);
            } else { // home page
                this.titleService.setTitle(`${pageTitle}`);
            }
        }
    }
}
