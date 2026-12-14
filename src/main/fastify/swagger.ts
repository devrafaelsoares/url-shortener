import { SwaggerOptions } from "@fastify/swagger";
import { FastifySwaggerUiOptions } from "@fastify/swagger-ui";
import { jsonSchemaTransform } from "fastify-type-provider-zod";

import env from "@env";
import {
    BRAND_NAME,
    BRAND_DESCRIPTION,
    FAVICON_PNG_32_BASE64,
    FAVICON_SVG,
    LOGO_NEGATIVE_SVG,
    SWAGGER_CSS,
} from "@presentation/brand/logo";

export const swaggerOptions: SwaggerOptions = {
    openapi: {
        openapi: "3.0.0",
        info: {
            title: `${BRAND_NAME} API`,
            description: BRAND_DESCRIPTION,
            version: "1.0.0",
            contact: {
                name: "devrafaelsoares",
                email: "contato.devrafaelsoares@gmail.com",
                url: "https://devrafaelsoares.com.br",
            },
        },
        servers: [
            {
                url: env.NODE_ENV === "production" ? `https://${env.APP_DOMAIN.replace(/^https?:\/\//, "")}` : "http://192.168.3.202:8080",
                description: env.NODE_ENV === "production" ? "Production Server" : "Development Server"
            }
        ],
        components: {
            securitySchemes: {
                cookieAuth: {
                    type: "apiKey",
                    in: "cookie",
                    name: "API_AUTH",
                    description: "Cookie HttpOnly de Autenticação gerado no Login",
                },
            },
        },
        security: [
            {
                cookieAuth: [],
            },
        ],
    },

    transform: jsonSchemaTransform,
};

export const swaggerUiOptions: FastifySwaggerUiOptions = {
    routePrefix: "/docs",
    logo: { type: "image/svg+xml", content: LOGO_NEGATIVE_SVG },
    theme: {
        title: `${BRAND_NAME} API`,
        css: [{ filename: "atalho.css", content: SWAGGER_CSS }],
        favicon: [
            { filename: "favicon.svg", rel: "icon", type: "image/svg+xml", sizes: "any", content: FAVICON_SVG },
            {
                filename: "favicon-32.png",
                rel: "icon",
                type: "image/png",
                sizes: "32x32",
                content: Buffer.from(FAVICON_PNG_32_BASE64, "base64"),
            },
        ],
    },
    uiConfig: {
        withCredentials: true,
    },
};
