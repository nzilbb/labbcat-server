import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';

import { MessageService, LabbcatService, Response, SerializationDescriptor, Parameter } from 'labbcat-common';
import { AdminComponent } from '../admin-component';

@Component({
  selector: 'app-admin-formatter',
  templateUrl: './admin-formatter.component.html',
  styleUrl: './admin-formatter.component.css'
})
export class AdminFormatterComponent extends AdminComponent implements OnInit {
    loading = false;
    mimeType: string;
    descriptor: SerializationDescriptor;
    schema: any;
    parameters: Parameter[]

    constructor(
        labbcatService: LabbcatService,
        messageService: MessageService,
        private route: ActivatedRoute
    ) {
        super(labbcatService, messageService, route, "serialization.help");
    }

    ngOnInit(): void {
        this.mimeType = this.route.snapshot.paramMap.get('mimeType');
        this.readDescriptor().then(()=>{
            this.readSchema().then(()=>{
                this.readParameters();
            });
        });
    }
    
    readSchema(): Promise<void> {
        this.loading = true;
        return new Promise((resolve, reject)=>{
            this.labbcatService.labbcat.getSchema((schema, errors, messages) => {
                this.schema = schema;
                this.loading = false;
                resolve();
            });
        });
    }
    
    readDescriptor(): Promise<void> {
        this.loading = true; 
        return new Promise((resolve, reject)=>{
            this.labbcatService.labbcat.getSerializerDescriptors(
                (descriptors, errors, messages) => {
                    for (let descriptor of descriptors) {
                        if (descriptor.mimeType == this.mimeType) {
                            this.descriptor = descriptor as SerializationDescriptor;
                            resolve();
                            return;
                        }
                    } // next serializer
                    // if we got this far, it's not a serializer, maybe a deserializer only
                    this.labbcatService.labbcat.getDeserializerDescriptors(
                        (descriptors, errors, messages) => {
                            for (let descriptor of descriptors) {
                                if (descriptor.mimeType == this.mimeType) {
                                    this.descriptor = descriptor as SerializationDescriptor;
                                    resolve();
                                    return;
                                }
                            } // next serializer
                            // if we got this far, it's not a deserializer either
                            this.messageService.error(
                                `Invalid formatter type: ${this.mimeType}`);
                            reject("Invalid formatter type");
                        }); // getDeserializerDescriptors
                }); // getSerializerDescriptors
        });
    }
    readParameters(): Promise<void> {
        this.loading = true; 
        return new Promise((resolve, reject)=>{
            this.labbcatService.labbcat.createRequest(
                "serialization", null, (parameters, errors, messages) => {
                    this.loading = false;
                    if (errors) errors.forEach(m => this.messageService.error(m));
                    if (messages) messages.forEach(m => this.messageService.info(m));
                    this.parameters = [];
                    for (let parameter of parameters) {
                        this.parameters.push(parameter as Parameter)
                    }
                    resolve();
                },
                `${this.labbcatService.labbcat.baseUrl}api/admin/serialization/${this.mimeType}`)
                .send();
        });
    }
    updating = false;
    updateParameters(): void {
        this.updating = true;
        const values = {};
        for (let parameter of this.parameters) {
            values[parameter.name] = parameter.value;
        }
        const put = this.labbcatService.labbcat.createRequest(
            "serialization", null, (parameters, errors, messages) => {
                this.loading = false;
                this.changed = false;
                if (errors) errors.forEach(m => this.messageService.error(m));
                if (messages) messages.forEach(m => this.messageService.info(m));
            },
            `${this.labbcatService.labbcat.baseUrl}api/admin/serialization/${this.mimeType}`,
            "PUT");
        put.setRequestHeader("Content-Type", "application/x-www-form-urlencoded");
        put.send(this.labbcatService.labbcat.parametersToQueryString(values));
    }
}
