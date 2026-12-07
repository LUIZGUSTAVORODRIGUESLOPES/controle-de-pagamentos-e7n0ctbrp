/// <reference path="../pb_data/types.d.ts" />
/**
 * Adiciona o 13º salário:
 * - 'decimo' como valor válido do campo type (select) em reimbursements
 * - novo campo installment (number, opcional: 1 = 1ª parcela/Nov, 2 = 2ª parcela/Dez)
 */
migrate(
  (app) => {
    const collection = app.findCollectionByNameOrId('reimbursements')

    // 1) type: adiciona 'decimo' mantendo os valores existentes
    const typeField = collection.fields.getByName('type')
    if (!typeField.values.includes('decimo')) {
      typeField.values.push('decimo')
    }

    // 2) installment: número opcional (1 ou 2)
    if (!collection.fields.getByName('installment')) {
      collection.fields.add(
        new Field({
          name: 'installment',
          type: 'number',
          required: false,
          onlyInt: true,
          min: 1,
          max: 2,
        }),
      )
    }

    app.save(collection)
  },
  (app) => {
    const collection = app.findCollectionByNameOrId('reimbursements')

    const typeField = collection.fields.getByName('type')
    typeField.values = typeField.values.filter((v) => v !== 'decimo')

    if (collection.fields.getByName('installment')) {
      collection.fields.removeByName('installment')
    }

    app.save(collection)
  },
)
