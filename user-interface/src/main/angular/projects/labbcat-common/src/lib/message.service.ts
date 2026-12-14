import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class MessageService {
    messages: string[] = [];
    errors: string[] = [];

    constructor() { }
    
    info(message: string): void {
        this.messages.push(message);
        setTimeout(function() { this.messages.shift(); }.bind(this), 10000); // TODO find a better way
    }
    
    error(message: string): void {
        if (message.startsWith('SyntaxError: JSON.parse: unexpected character at line 1 column 1 of the JSON data: <!DOCTYPE html>') || // firefox
            message.startsWith('SyntaxError: Unexpected token \'<\', "<!DOCTYPE "... is not valid JSON: <!DOCTYPE html>')) { // chrome
            this.errors.push('Cannot complete task or open link while logged-out'); // TODO i18n
        } else {
            this.errors.push(message);
        }
        setTimeout(function() { this.errors.shift(); }.bind(this), 30000); // TODO find a better way
    }

}
