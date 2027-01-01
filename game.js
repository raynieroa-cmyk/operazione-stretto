// Pagina vecchia in memoria: ricarica quella nuova (una sola volta)
if(!sessionStorage.getItem('ricaricata')){sessionStorage.setItem('ricaricata','1');location.replace(location.pathname+'?r='+Date.now())}
else document.getElementById('info').textContent='Pagina vecchia in memoria: chiudi questa scheda e riapri il link.';
