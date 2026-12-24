# Dockerfile pour le site officiel 8 American
# Image légère nginx servant les fichiers statiques

FROM nginx:1.27-alpine

# Copie la configuration nginx
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY securite.conf /etc/nginx/securite.conf

# Supprime le contenu par défaut et copie le site
RUN rm -rf /usr/share/nginx/html/*
# dist/ est fabriqué sur le poste par « npm run build »
COPY dist /usr/share/nginx/html/

# Permissions correctes
RUN chmod -R 755 /usr/share/nginx/html

EXPOSE 9024

# Healthcheck pour Coolify
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -q --spider http://localhost:9024/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
