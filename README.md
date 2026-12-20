# Copiloto de ganhos

App web para motoristas que dirigem com Uber e 99. Mostra quanto falta para a meta do dia, separa os ganhos de cada app e indica quais regiões renderam mais por hora no histórico do próprio motorista.

**[Abrir o app](https://nicolasnovais.github.io/copiloto-ganhos/)** · **[Ver com dados de exemplo](https://nicolasnovais.github.io/copiloto-ganhos/?demo)** · **[Manual de uso (PDF)](https://nicolasnovais.github.io/copiloto-ganhos/docs/manual.pdf)**

![Três telas do app: turno aberto, ganhos por app e construção da meta](docs/capa.png)

## O que faz

| Tela        | Para que serve                                                          |
| ----------- | ----------------------------------------------------------------------- |
| **Agora**   | Abre e encerra o turno, mostra a meta de hoje, o ganho por hora e os km |
| **Onde ir** | Ordena as regiões pelo ganho por hora no dia e horário atuais           |
| **Corrida** | Diz se uma oferta atinge os mínimos por km e por hora                   |
| **Ganhos**  | Uber, 99 e a soma dos dois: hoje, em 7 dias e no mês                    |
| **Carro**   | Compara carro próprio e de locadora, com todos os custos                |
| **Meta**    | Monta a meta com itens livres e mostra quanto cada hora precisa render  |

O menu fica na lateral esquerda e aparece pelo botão do topo. O app também mede os km pelo GPS, avisa do rodízio de São Paulo, funciona sem internet depois da primeira visita, exporta CSV e faz backup.

| Agora                         | Ganhos                          | Carro                         | Meta                        |
| ----------------------------- | ------------------------------- | ----------------------------- | --------------------------- |
| ![Tela Agora](docs/agora.png) | ![Tela Ganhos](docs/resumo.png) | ![Tela Carro](docs/carro.png) | ![Tela Meta](docs/meta.png) |

## Privacidade

Os lançamentos ficam no navegador de quem usa. Não há servidor, conta nem rastreamento. O GPS serve para somar a distância e sugerir a região; o app não guarda o trajeto. A única chamada externa busca a fonte no Google Fonts.

Limpar os dados do navegador apaga os lançamentos. Baixe um backup em **Ajustes** de vez em quando.

## Limites

- Não se conecta à Uber nem à 99. O motorista digita os ganhos.
- Não enxerga a procura da cidade ao vivo. A ordem das regiões vem do histórico de quem usa.
- O GPS só mede com a tela ligada e o app à frente.
- Os valores iniciais são exemplos. Troque pelos seus.

## Como as contas funcionam

- **Meta do mês:** itens da meta + custos fixos do carro. Cada hora conta já sem combustível e, no carro próprio, sem manutenção.
- **Meta do dia:** o que falta no mês, dividido pelos dias de trabalho restantes.
- **Dia de trabalho:** vira às 4h, para que a madrugada conte no dia anterior.
- **Regiões:** poucas horas pesam menos. Meia hora excelente não passa à frente de seis horas boas.
- **Locadora:** o km acima da franquia entra no custo. A caução não entra, porque é devolvida.

## Rodar no computador

Não há etapa de build nem dependências. Qualquer servidor de arquivos estáticos serve:

```sh
npx serve .
```

Os testes pedem Node 20 ou mais recente:

```sh
npm test
```

## Organização

```
index.html            estrutura da página
css/estilo.css        visual escuro, pensado para o uso no carro
js/logica.js          contas puras, sem acesso à tela
js/app.js             telas, armazenamento e GPS
sw.js                 uso sem internet
test/logica.test.js   testes das contas
```

Projeto independente, sem vínculo com a Uber ou a 99. Código sob a [licença MIT](LICENSE).
